// 생활 규칙: 회복 기록, 과태료 → 공동체기금, 선생님 옆자리(원래 자리 지키기), 안전한 한 주 보너스
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite } from "../lib/server/db/client.ts";
import { transactions } from "../lib/server/db/schema.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { suggestedStep, timeoutEndsAtSettle } from "../lib/odyssey/conduct.ts";
import { bulkCreateStudents, createClassWithTeacher, setFeature, settle } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding } from "../lib/server/services/student.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { assignSeat, classSeats, createSeats, randomSeating, requestSeat, seatMap } from "../lib/server/services/life.ts";
import { conductBoard, endTimeouts, giveSafeWeekBonus, myTimeout, recordConduct } from "../lib/server/services/conduct.ts";
import { currentGoal, saveGoal } from "../lib/server/services/world.ts";

const START = "2027-03-08";
const day = (n: number) => addDays(START, n - 1);

async function setup(n: number) {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, Array.from({ length: n }, (_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((s) => s.studentId);
  for (const id of ids) { assert.ok((await chooseJob(db, id, "reporter")).ok || (await chooseJob(db, id, "designer")).ok || (await chooseJob(db, id, "banker")).ok); await finishOnboarding(db, id); }
  return { db, classId, ids, teacher: { id: teacherId, classId, startDate: START } };
}
const give = (db: Awaited<ReturnType<typeof openPglite>>, studentId: string, cashDelta: number) => db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId, kind: "adjustment", cashDelta }));

test("생활 규칙 단계 권하기와 옆자리 되돌리는 날", () => {
  assert.deepEqual([0, 1, 2, 3, 5].map(suggestedStep), [2, 3, 3, 4, 4]);
  assert.equal(timeoutEndsAtSettle("2027-03-10", "2027-03-12"), true);
  assert.equal(timeoutEndsAtSettle("2027-03-12", "2027-03-12"), false, "주급날 당일에 옮겼으면 다음 주급날까지");
});

test("회복 기록과 과태료: 과태료는 공동체기금 금액에 더하고 참여 횟수에는 넣지 않음", async () => {
  const { db, classId, ids: [a, b] } = await setup(2);
  assert.ok((await saveGoal(db, classId, { title: "피구 대회", description: "다 함께 피구", target: 1000, minDonations: 1 })).ok);
  assert.equal((await recordConduct(db, classId, { studentId: a, behavior: "복도에서 뛰기", action: "note", memo: "사과하기" }, day(3))).ok, true);
  assert.equal((await recordConduct(db, classId, { studentId: a, behavior: "아무거나", action: "note", memo: "" }, day(3))).ok, false, "정해진 일만");
  assert.equal((await recordConduct(db, classId, { studentId: a, behavior: "친구 놀리기", action: "fine", memo: "", amount: 100 }, day(3))).ok, false, "현금이 없으면 과태료 못 받음");
  await give(db, a, 300);
  assert.equal((await recordConduct(db, classId, { studentId: a, behavior: "친구 놀리기", action: "fine", memo: "", amount: 150 }, day(3))).ok, false, "정해진 금액만");
  assert.ok((await recordConduct(db, classId, { studentId: a, behavior: "친구 놀리기", action: "fine", memo: "세 번째", amount: 200 }, day(3))).ok);
  const goal = (await currentGoal(db, classId))!;
  assert.equal(goal.total, 200, "과태료가 공동체기금에 더해짐");
  assert.equal(goal.joined, 0, "과태료는 참여 횟수가 아님");
  const kinds = (await db.select().from(transactions).where(eq(transactions.studentId, a))).map((t) => [t.kind, t.cashDelta]);
  assert.deepEqual(kinds.filter(([k]) => k === "conduct" || k === "fine"), [["conduct", 0], ["fine", -200]]);
  const board = await conductBoard(db, classId, day(3));
  assert.equal(board.people.find((p) => p.id === a)?.thisWeek, 2);
  assert.equal(board.people.find((p) => p.id === b)?.thisWeek, 0);
  assert.equal((await recordConduct(db, "00000000-0000-0000-0000-000000000000", { studentId: a, behavior: "기타", action: "note", memo: "" }, day(3))).ok, false, "다른 반 학생은 못 고름");
});

test("선생님 옆자리: 원래 자리는 비워 두고 지키다가 주급날 정산에서 돌아감", async () => {
  const { db, classId, ids: [a, b, c], teacher } = await setup(3);
  assert.ok((await createSeats(db, classId, [{ label: "1", kind: "standard" }, { label: "2", kind: "standard" }, { label: "3", kind: "standard" }, { label: "교탁 옆", kind: "standard" }])).ok);
  const seat = async (label: string) => (await classSeats(db, classId)).find((s) => s.label === label)!;
  assert.ok((await assignSeat(db, classId, (await seat("1")).id, a)).ok);
  assert.ok((await assignSeat(db, classId, (await seat("2")).id, b)).ok);
  assert.equal((await recordConduct(db, classId, { studentId: c, behavior: "위험한 장난", action: "seat", memo: "", seatId: (await seat("교탁 옆")).id }, day(3))).ok, false, "자리가 없는 학생은 못 옮김");
  assert.ok((await recordConduct(db, classId, { studentId: a, behavior: "위험한 장난", action: "seat", memo: "", seatId: (await seat("교탁 옆")).id }, day(3))).ok);
  assert.equal((await seat("교탁 옆")).occupantId, a);
  assert.equal((await seat("1")).occupantId, null);
  assert.equal((await seat("1")).held, true);
  assert.deepEqual(await myTimeout(db, a), { original: "1" });

  await setFeature(db, classId, c, "housing", true);
  await give(db, c, 2000);
  assert.equal((await requestSeat(db, c, (await seat("1")).id, day(3))).ok, false, "비워 둔 자리는 신청 못 함");
  assert.equal((await seatMap(db, c, classId)).seats.find((s) => s.label === "1")?.taken, true);
  assert.equal((await assignSeat(db, classId, (await seat("1")).id, c)).ok, false, "선생님도 먼저 돌려보내야 배정");
  const shuffled = await randomSeating(db, classId, () => 0.5);
  assert.ok(shuffled.ok);
  assert.equal((await seat("교탁 옆")).occupantId, a, "무작위 배치에서도 옆자리 학생은 그대로");
  assert.equal((await seat("1")).occupantId, null, "비워 둔 자리에 다른 친구가 앉지 않음");

  assert.ok((await settle(db, teacher, 2, day(12))).ok);
  assert.equal((await seat("1")).occupantId, a, "주급날 정산에서 원래 자리로");
  assert.equal((await seat("교탁 옆")).occupantId, null);
  assert.equal(await myTimeout(db, a), null);
  assert.equal(await endTimeouts(db, classId, { studentId: a }), 0);
});

test("칠판 왼쪽 선생님 옆자리: 하나만, 생활 규칙에서만 쓰고 신청·무작위·직접 배정에서는 빠짐", async () => {
  const { addTeacherSeat, replaceSeatsWithLayout } = await import("../lib/server/services/life.ts");
  const { db, classId, ids: [a, b] } = await setup(2);
  assert.ok((await createSeats(db, classId, [{ label: "1", kind: "standard" }])).ok);
  assert.ok((await addTeacherSeat(db, classId)).ok);
  assert.equal((await addTeacherSeat(db, classId)).ok, false, "학급에 하나");
  const near = async () => (await classSeats(db, classId)).find((s) => s.kind === "teacher")!;
  assert.ok((await replaceSeatsWithLayout(db, classId, [{ row: 1, col: 1, kind: "standard" }, { row: 1, col: 2, kind: "standard" }])).ok);
  assert.ok(await near(), "배치도를 새로 만들어도 남음");
  assert.equal((await assignSeat(db, classId, (await near()).id, a)).ok, false);
  await setFeature(db, classId, a, "housing", true); await give(db, a, 2000);
  assert.equal((await requestSeat(db, a, (await near()).id, day(3))).ok, false);
  const mixed = await randomSeating(db, classId);
  assert.ok(mixed.ok && mixed.placed === 2);
  assert.equal((await near()).occupantId, null, "무작위로 앉지 않음");
  const spot = (await conductBoard(db, classId, day(3))).emptySeats[0];
  assert.equal(spot.kind, "teacher");
  assert.ok((await recordConduct(db, classId, { studentId: b, behavior: "위험한 장난", action: "seat", memo: "", seatId: spot.id }, day(3))).ok);
  assert.equal((await near()).occupantId, b);
  assert.equal(await endTimeouts(db, classId, { studentId: b }), 1);
  assert.equal((await near()).occupantId, null);
});

test("안전한 한 주 보너스: 반 전체 한 주에 한 번", async () => {
  const { db, classId, ids } = await setup(2);
  const first = await giveSafeWeekBonus(db, classId, day(5));
  assert.ok(first.ok && first.given === 2 && first.week === 1);
  assert.equal((await giveSafeWeekBonus(db, classId, day(5))).ok, false);
  assert.ok((await giveSafeWeekBonus(db, classId, day(12))).ok, "다음 주는 또 줄 수 있음");
  const cash = (await db.select().from(transactions).where(eq(transactions.studentId, ids[0]))).filter((t) => t.kind === "safety_bonus").length;
  assert.equal(cash, 2);
  assert.equal((await conductBoard(db, classId, day(12))).bonusGiven, true);
});
