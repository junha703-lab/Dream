// 테스트 계정: 잠금 없이, 돈 걱정 없이. 우리 반 정원·합계·자리에서는 빠진다
import assert from "node:assert/strict";
import test from "node:test";
import { openPglite } from "../lib/server/db/client.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { FEATURES, TESTER } from "../lib/odyssey/config.ts";
import { heroLevel, heroXp, MAX_LEVEL } from "../lib/odyssey/hero.ts";
import { bulkCreateStudents, createClassWithTeacher, setTester } from "../lib/server/services/teacher.ts";
import { chooseJob, classmates, finishOnboarding, getStudent, jobChoices, saveMoney, submitTask } from "../lib/server/services/student.ts";
import { applyPosting, bankDesk, classSeats, createPosting, createSeats, jobBoard, randomSeating } from "../lib/server/services/life.ts";
import { buyItem, saveItem, shopView } from "../lib/server/services/shop.ts";
import { syncProgress } from "../lib/server/services/progress.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { saveGame, studentGame } from "../lib/server/services/game.ts";
import { currentGoal, donate, saveGoal } from "../lib/server/services/world.ts";

const START = "2027-03-08";
const day = (n: number) => addDays(START, n - 1);

test("테스트 계정은 모두 열리고, 진짜 학생의 몫은 건드리지 않는다", async () => {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const made = await bulkCreateStudents(db, classId, [{ name: "가나", number: 1 }, { name: "시험", number: 99 }]);
  assert.ok(made.ok);
  const [a, t] = made.issued.map((s) => s.studentId);
  for (const id of [a, t]) { assert.ok((await chooseJob(db, id, "reporter")).ok); await finishOnboarding(db, id); }
  assert.equal((await setTester(db, crypto.randomUUID(), t, true, 1)).ok, false, "다른 반 선생님은 못 켬");
  assert.ok((await setTester(db, classId, t, true, 1)).ok);

  const mine = await syncProgress(db, t, 1);
  assert.deepEqual([...mine.open].sort(), [...FEATURES].sort(), "첫날에도 모두 열림");
  assert.equal(heroLevel(heroXp(mine.progress)).level, MAX_LEVEL);
  assert.ok((await syncProgress(db, a, 1)).open.size < FEATURES.length, "다른 학생은 그대로");
  assert.equal((await getStudent(db, t))!.cash, TESTER.full);

  // 돈이 떨어지지 않음 + 은행 합계에서 빠짐
  assert.ok((await saveMoney(db, t, 100, day(1))).ok);
  assert.equal((await getStudent(db, t))!.cash, TESTER.full - 100, "쓴 만큼은 줄어 보임");
  await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: t, kind: "adjustment", cashDelta: -950_000 }));
  assert.equal((await getStudent(db, t))!.cash, TESTER.full, "바로 다시 채움");
  const desk = await bankDesk(db, classId, day(1));
  assert.deepEqual([desk.students, desk.totalSavings, desk.changeFromYesterday, desk.todaySaving.total], [1, 0, 0, 0]);

  // 상점: 한 주 제한이 없고 수량이 줄지 않음
  assert.ok((await saveItem(db, classId, null, { name: "사탕", icon: "art:candy", description: "", price: 150, stock: 2, weeklyLimit: 1 })).ok);
  const item = (await shopView(db, t, classId, day(1))).items[0];
  for (let i = 0; i < 3; i += 1) assert.ok((await buyItem(db, t, item.id, day(1))).ok);
  assert.equal((await shopView(db, t, classId, day(1))).items[0].stock, 2);

  // 공고 자리·직업 정원·자리 섞기·친구 목록에서 빠짐
  assert.ok((await createPosting(db, { id: teacherId, classId }, { title: "시험 공고", description: "한 명만 하는 일", reward: 150, capacity: 1, worldKey: "help", competencies: { community: 1 } }, day(1))).ok);
  assert.ok((await applyPosting(db, t, (await jobBoard(db, t, classId, day(1))).open[0].id, day(1))).ok);
  assert.equal((await jobBoard(db, a, classId, day(1))).open[0].left, 1);
  assert.equal((await jobChoices(db, classId)).find((j) => j.code === "reporter")!.used, 1);
  assert.equal((await classmates(db, a, classId)).length, 0);
  assert.ok((await createSeats(db, classId, [{ label: "1", kind: "standard" }])).ok);
  assert.ok((await randomSeating(db, classId)).ok);
  assert.equal((await classSeats(db, classId))[0].occupantId, a);

  // 공동체기금: 보탤 수는 있지만 반 합계와 인원에는 넣지 않음
  assert.ok((await saveGoal(db, classId, { title: "영화 보기", description: "다 함께 영화 보기", target: 5000, minDonations: 1 })).ok);
  const goal = (await currentGoal(db, classId))!;
  const gave = await donate(db, t, goal.id, 100, day(1));
  assert.ok(gave.ok && !gave.achieved);
  assert.deepEqual([(await currentGoal(db, classId))!.total, goal.members], [0, 1]);

  // 업무 기록도 하루 횟수와 주말에 걸리지 않음
  for (let i = 0; i < 4; i += 1) assert.ok((await submitTask(db, t, { taskKey: "reporter_interview", summary: "시험으로 적어요" }, day(i < 3 ? 1 : 6))).ok);
  assert.equal((await submitTask(db, a, { taskKey: "reporter_interview", summary: "주말에 적어요" }, day(6))).ok, false);

  // 게임은 시간과 조건 없이
  assert.ok((await saveGame(db, classId, null, { title: "게임", url: "https://example.com/g", description: "" })).ok);
  const night = new Date(`${day(1)}T20:00:00+09:00`);
  assert.equal((await studentGame(db, t, classId, day(1), night, true)).state, "open");
  assert.equal((await studentGame(db, a, classId, day(1), night)).state, "closed");

  assert.ok((await setTester(db, classId, t, false, 1)).ok);
  assert.ok((await syncProgress(db, t, 1)).open.size < FEATURES.length, "끄면 다시 규칙대로");
});
