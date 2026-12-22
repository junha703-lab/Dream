// 오늘의 게임: 업무 둘과 공고 하나를 확인받은 학생만 게임 시간에 주소를 받고, 하루에 하나를 반 전체가 같이 한다
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite } from "../lib/server/db/client.ts";
import { postingApplications, postings, taskSubmissions } from "../lib/server/db/schema.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { checkGame, gameClock, gameState, gameSteps, pickGame } from "../lib/odyssey/game.ts";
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
  const t = (taskKey: string, status: string) => ({ taskKey, status });
  const at = (hms: string) => gameClock(new Date(`2027-03-08T${hms}+09:00`));
  for (const x of ["10:20:00", "10:34:59", "12:10:00", "12:44:59"]) assert.equal(at(x).inHours, true, x);
  for (const x of ["00:00:00", "08:59:00", "10:19:59", "10:35:00", "12:09:59", "12:45:00", "22:20:00"]) assert.equal(at(x).inHours, false, x);
  assert.equal(at("10:19:00").nextMs, 60_000);
  assert.equal(at("10:30:00").nextMs, 300_000);
  assert.equal(at("13:00:00").nextMs, (21 * 60 + 20) * 60_000, "다음 날 중간놀이까지");
  const two = [t("a", "confirmed"), t("b", "confirmed")];
  assert.deepEqual(gameSteps([], []), { task: "todo", extra: "todo", posting: "todo" });
  assert.deepEqual(gameSteps([t("a", "confirmed"), t("b", "pending")], ["submitted"]), { task: "done", extra: "waiting", posting: "waiting" });
  assert.equal(gameSteps([t("a", "confirmed"), t("a", "confirmed"), t("b", "returned")], []).extra, "todo", "같은 업무나 돌려받은 업무는 세지 않음");
  assert.equal(gameState(true, gameSteps(two, ["confirmed"])), "open");
  assert.equal(gameState(false, gameSteps(two, ["confirmed"])), "closed", "시간이 아니면 닫힘");
  assert.equal(gameState(true, gameSteps(two, [])), "locked", "공고가 빠지면 잠김");
  assert.equal(gameState(true, gameSteps(two, ["working"])), "locked", "지원만 한 공고는 안 됨");
  assert.equal(gameState(true, gameSteps([two[0]], ["confirmed"])), "locked", "한 가지 더가 빠지면 잠김");
  assert.equal(gameState(true, gameSteps(two, ["submitted"])), "waiting");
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

  const see = async (id: string, d: number, clock = "10:25") => { const { state, game } = await studentGame(db, id, classId, day(d), new Date(`${day(d)}T${clock}:00+09:00`)); return { state, game }; };
  assert.deepEqual(await see(a, 1), { state: "locked", game: null });
  const [post] = await db.insert(postings).values({ classId, title: "칠판 지우기", description: "칠판을 지워요", reward: 150, capacity: 2, worldKey: "space", competencies: { community: 1 } }).returning({ id: postings.id });
  for (const id of [a, b]) {
    for (const taskKey of ["police_patrol", "police_stop"]) assert.ok((await submitTask(db, id, { taskKey, summary: "바른 사용을 알려 줬어요" }, day(1))).ok);
    assert.equal((await see(id, 1)).state, "locked", "공고를 내기 전");
    await db.insert(postingApplications).values({ postingId: post.id, studentId: id, status: "submitted", day: 1, week: 1 });
  }
  assert.deepEqual(await see(a, 1), { state: "waiting", game: null }, "확인 전에는 이름도 주소도 주지 않는다");
  const confirm = async (id: string) => {
    await db.update(taskSubmissions).set({ status: "confirmed" }).where(eq(taskSubmissions.studentId, id));
    await db.update(postingApplications).set({ status: "confirmed" }).where(eq(postingApplications.studentId, id));
  };
  await confirm(a);
  assert.equal((await see(b, 1)).state, "waiting", "친구가 확인받아도 나는 그대로");
  await confirm(b);
  const [ga, gb] = await Promise.all([see(a, 1), see(b, 1, "12:44")]);
  assert.ok(ga.game);
  assert.deepEqual(ga, gb, "같은 게임");
  for (const clock of ["10:19", "10:35", "12:45"]) assert.deepEqual(await see(a, 1, clock), { state: "closed", game: null }, `${clock}에는 주소를 주지 않음`);
  assert.equal((await see(a, 2)).state, "locked", "다음 날은 다시 처음부터");
  assert.equal((await see(a, 6)).state, "closed", "주말");
  assert.deepEqual((await gameBoard(db, classId, day(1))).people.map((p) => p.state), ["open", "open"]);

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
