// 오늘의 게임: 업무를 확인받은 학생만 주소를 받고, 하루에 하나를 반 전체가 같이 한다
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite } from "../lib/server/db/client.ts";
import { taskSubmissions } from "../lib/server/db/schema.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { checkGame, gameState, pickGame } from "../lib/odyssey/game.ts";
import { bulkCreateStudents, createClassWithTeacher } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding, submitTask } from "../lib/server/services/student.ts";
import { chooseTodayGame, classHasGames, gameBoard, saveGame, setGameActive, studentGame } from "../lib/server/services/game.ts";

const START = "2027-03-08";
const day = (n: number) => addDays(START, n - 1);

test("링크 확인, 참여 조건, 뽑기 규칙", () => {
  const ok = { title: " 분수 게임 ", url: "https://game.example.com/a", description: "" };
  const checked = checkGame(ok);
  assert.ok(checked.ok && checked.game.title === "분수 게임");
  for (const url of ["http://game.example.com", "javascript:alert(1)", "https://", "https://a:b@game.example.com", "그냥 글"]) assert.equal(checkGame({ ...ok, url }).ok, false, url);
  assert.equal(checkGame({ ...ok, title: " " }).ok, false);
  assert.equal(gameState(true, []), "locked");
  assert.equal(gameState(true, ["returned"]), "locked");
  assert.equal(gameState(true, ["pending"]), "waiting");
  assert.equal(gameState(true, ["pending", "confirmed"]), "open");
  assert.equal(gameState(false, ["confirmed"]), "closed");
  const games = [{ id: 1, pickedOn: "2027-03-08" }, { id: 2, pickedOn: null }, { id: 3, pickedOn: null }];
  assert.deepEqual([0, 0.99].map((r) => pickGame(games, () => r)?.id), [2, 3], "안 해 본 게임부터");
  assert.equal(pickGame([], () => 0), null);
});

test("확인받은 날에만 열리고, 반 전체가 같은 게임을 하며, 다른 반은 건드릴 수 없다", async () => {
  const db = await openPglite();
  const { classId } = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "246810", startDate: START });
  const other = await createClassWithTeacher(db, { classCode: "602", className: "6학년 2반", teacherName: "담임", pin: "135791", startDate: START });
  const made = await bulkCreateStudents(db, classId, [{ name: "가나", number: 1 }, { name: "다라", number: 2 }]);
  assert.ok(made.ok);
  const [a, b] = made.issued.map((s) => s.studentId);
  for (const id of [a, b]) { assert.ok((await chooseJob(db, id, "police")).ok); await finishOnboarding(db, id); }
  assert.equal(await classHasGames(db, classId), false);
  for (const n of [1, 2, 3]) assert.ok((await saveGame(db, classId, null, { title: `게임${n}`, url: `https://g${n}.example.com/`, description: "" })).ok);
  assert.equal(await classHasGames(db, classId), true);
  assert.equal(await classHasGames(db, other.classId), false);

  const see = (id: string, d: number) => studentGame(db, id, classId, day(d));
  assert.deepEqual(await see(a, 1), { state: "locked", game: null });
  for (const id of [a, b]) assert.ok((await submitTask(db, id, { taskKey: "police_patrol", summary: "바른 사용을 알려 줬어요" }, day(1))).ok);
  assert.deepEqual(await see(a, 1), { state: "waiting", game: null }, "확인 전에는 이름도 주소도 주지 않는다");
  await db.update(taskSubmissions).set({ status: "confirmed" }).where(eq(taskSubmissions.studentId, a));
  assert.equal((await see(b, 1)).state, "waiting", "친구가 확인받아도 나는 그대로");
  await db.update(taskSubmissions).set({ status: "confirmed" }).where(eq(taskSubmissions.studentId, b));
  const [ga, gb] = await Promise.all([see(a, 1), see(b, 1)]);
  assert.ok(ga.game);
  assert.deepEqual(ga, gb, "같은 게임");
  assert.equal((await see(a, 2)).state, "locked", "다음 날은 다시 업무부터");
  assert.equal((await see(a, 6)).state, "closed", "주말");

  // 세 번의 날 동안 겹치지 않는다
  const seen = new Set<string | null>();
  for (const d of [1, 2, 3]) seen.add((await gameBoard(db, classId, day(d))).todayId);
  assert.equal(seen.size, 3);

  const board = await gameBoard(db, classId, day(3));
  const next = board.games.find((g) => g.id !== board.todayId)!;
  assert.equal((await chooseTodayGame(db, other.classId, next.id, day(3))).ok, false);
  assert.equal((await setGameActive(db, other.classId, next.id, false)).ok, false);
  assert.equal((await saveGame(db, other.classId, next.id, { title: "바꿈", url: "https://x.example.com", description: "" })).ok, false);
  assert.ok((await chooseTodayGame(db, classId, next.id, day(3))).ok);
  assert.equal((await gameBoard(db, classId, day(3))).todayId, next.id);
  assert.ok((await setGameActive(db, classId, next.id, false)).ok);
  assert.notEqual((await gameBoard(db, classId, day(3))).todayId, next.id, "쉬게 하면 다른 게임이 뽑힌다");
});
