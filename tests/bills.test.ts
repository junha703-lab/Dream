// 미리 내기: 주거비는 정산과 겹쳐도 한 주에 한 번, 선점비는 옮길 때 쓰고 쓰기 전에는 돌려받는다.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite, type Db } from "../lib/server/db/client.ts";
import { seatRequests, transactions } from "../lib/server/db/schema.ts";
import { bulkCreateStudents, createClassWithTeacher, openFlags, setFeature, settle } from "../lib/server/services/teacher.ts";
import { applySeatMoves, assignSeat, classSeats, createSeats, pendingSeatRequests, changeSeats, requestSeat, reviewSeatRequest, seatMap } from "../lib/server/services/life.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { getStudent } from "../lib/server/services/student.ts";
import { myBills, payBill, rentStates } from "../lib/server/services/bills.ts";
import { addDays, voyageDay } from "../lib/odyssey/calendar.ts";

const START = "2026-12-21";
const day = (n: number) => addDays(START, n - 1);

async function setup(cash: number) {
  const db: Db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const made = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }, { name: "박서윤", number: 2 }]);
  assert.ok(made.ok && made.issued.length === 2);
  const [a, b] = made.issued.map((x) => x.studentId);
  assert.ok((await createSeats(db, classId, [{ label: "1", kind: "standard" }, { label: "2", kind: "standard" }, { label: "3", kind: "standard" }])).ok);
  const seats = await classSeats(db, classId);
  for (const [i, id] of [a, b].entries()) {
    assert.ok((await assignSeat(db, classId, seats[i].id, id)).ok);
    await setFeature(db, classId, id, "housing", true);
    if (cash) await applyMoney(db, { studentId: id, kind: "adjustment", cashDelta: cash });
  }
  const money = async (id: string) => (await getStudent(db, id))!.cash;
  const bills = (id: string, d: string) => myBills(db, id, classId, voyageDay(START, d));
  return { db, classId, teacher: { id: teacherId, classId, startDate: START }, a, b, seats, money, bills };
}

test("주거비 미리 내기: 한 주에 한 번, 정산 때 또 나가지 않고, 다음 주에 다시 낸다", async () => {
  const { db, classId, teacher, a, b, money, bills } = await setup(1000);
  assert.equal((await payBill(db, a, "rent", day(3))).ok, false, "1주차는 인턴 주간");
  assert.ok((await payBill(db, a, "rent", day(8))).ok);
  assert.equal(await money(a), 600);
  assert.equal((await payBill(db, a, "rent", day(9))).ok, false, "두 번 내지 않음");
  assert.equal((await bills(a, day(9))).rent.state, "paid");
  assert.equal((await bills(b, day(9))).rent.state, "due");

  // 2주차 금요일(1월 1일)은 쉬는 날이라 목요일이 주급날
  assert.equal(voyageDay(START, "2026-12-31").payday, true);
  assert.ok((await settle(db, teacher, 2, "2026-12-31")).ok);
  assert.equal(await money(a), 600, "미리 낸 학생은 또 나가지 않음");
  assert.equal(await money(b), 600, "내지 않은 학생은 정산 때 나감");
  assert.equal((await payBill(db, b, "rent", "2026-12-31")).ok, false, "정산에서 냈으면 더 내지 않음");
  assert.equal((await db.select().from(transactions).where(eq(transactions.kind, "rent"))).length, 2);
  assert.equal((await bills(a, day(15))).rent.state, "due", "다음 주는 새로");

  const { teacherFlags } = await import("../lib/server/db/schema.ts");
  await db.delete(teacherFlags);
  assert.ok((await payBill(db, a, "rent", day(15))).ok);
  assert.equal(await money(a), 200);
  assert.ok((await settle(db, teacher, 3, day(19))).ok);
  assert.ok(!(await openFlags(db, classId)).some((f) => f.kind === "rent_shortage" && f.studentId === a), "미리 냈으면 현금이 적어도 주거비 부족으로 뜨지 않음");
});

test("선점비 미리 내기: 한 번만, 돌려받기, 자리를 옮길 때 또 나가지 않음", async () => {
  const { db, classId, a, b, seats, money, bills } = await setup(1600);
  assert.ok((await payBill(db, a, "fee", day(8))).ok);
  assert.equal(await money(a), 100);
  assert.equal((await payBill(db, a, "fee", day(8))).ok, false);
  assert.ok((await payBill(db, a, "fee_back", day(8))).ok);
  assert.equal(await money(a), 1600);
  assert.equal((await payBill(db, a, "fee_back", day(8))).ok, false, "두 번 돌려받지 않음");
  assert.ok((await payBill(db, a, "fee", day(9))).ok, "다시 낼 수 있음");

  assert.ok((await requestSeat(db, a, seats[2].id, day(9))).ok, "미리 냈으면 현금이 모자라도 신청");
  const [request] = await pendingSeatRequests(db, classId);
  assert.equal(request.prepaid, true);
  assert.ok((await reviewSeatRequest(db, classId, request.id, true)).ok);
  assert.deepEqual(await applySeatMoves(db, classId), { moved: 1, returned: 0 });
  assert.equal(await money(a), 100, "옮길 때 또 나가지 않음");
  assert.equal((await bills(a, day(16))).fee.state, "due", "쓴 선점비는 사라짐");
  assert.equal((await payBill(db, a, "fee_back", day(16))).ok, false, "쓴 뒤에는 돌려받지 못함");

  // 미리 내지 않은 학생은 전처럼 옮길 때 나간다
  await db.insert(seatRequests).values({ classId, studentId: b, seatId: seats[0].id, status: "reserved" });
  assert.deepEqual(await applySeatMoves(db, classId), { moved: 1, returned: 0 });
  assert.equal(await money(b), 100);
  assert.equal((await payBill(db, b, "fee", day(16))).ok, false, "현금이 모자라면 못 냄");
});

test("앉은 자리 신청: 앉은 친구는 무작위로 옮기고, 선점비를 내고 앉은 자리는 지켜 준다", async () => {
  const { db, classId, a, b, seats } = await setup(1500);
  assert.ok((await assignSeat(db, classId, seats[2].id, null)).ok);
  assert.ok((await requestSeat(db, a, seats[1].id, day(8))).ok, "친구가 앉은 자리도 신청");
  assert.equal((await seatMap(db, a, classId)).pendingSeatId, seats[1].id);
  const [request] = await pendingSeatRequests(db, classId);
  assert.ok((await reviewSeatRequest(db, classId, request.id, true)).ok);
  assert.equal((await classSeats(db, classId))[1].occupantId, b, "자리 바꾸는 날 전에는 그대로");
  const r = await changeSeats(db, classId, START, day(15));
  assert.ok(r.ok && r.moved === 1 && r.returned === 0 && r.placed === 1 && r.unseated === 0);
  const after = await classSeats(db, classId);
  assert.equal(after[1].occupantId, a);
  assert.ok([after[0].occupantId, after[2].occupantId].includes(b), "앉아 있던 친구도 새 자리가 생김");

  assert.equal((await seatMap(db, b, classId)).seats[1].claimable, false);
  assert.match((await requestSeat(db, b, seats[1].id, day(16)) as { message: string }).message, /선점비를 내고 앉은/);
  // 확인을 거치지 않은 예약이 있어도 선점한 친구를 밀어내지 않는다
  await db.insert(seatRequests).values({ classId, studentId: b, seatId: seats[1].id, status: "reserved" });
  assert.deepEqual(await applySeatMoves(db, classId), { moved: 0, returned: 1 });
  assert.equal((await classSeats(db, classId))[1].occupantId, a);
});

test("미리 내기: 메뉴가 잠겼거나 자리가 없으면 내지 못하고, 자리 바꾸기가 끝나면 돌려받기만 된다", async () => {
  const { db, classId, a, b, seats, bills } = await setup(2000);
  await setFeature(db, classId, b, "housing", false);
  assert.equal((await payBill(db, b, "rent", day(8))).ok, false);
  assert.ok((await payBill(db, a, "fee", day(8))).ok);
  assert.ok((await assignSeat(db, classId, seats[0].id, null)).ok);
  assert.equal((await bills(a, day(8))).rent.state, "none");
  assert.equal((await bills(a, day(45))).fee.state, "paid");
  assert.ok((await payBill(db, a, "fee_back", day(45))).ok);
  assert.equal((await bills(a, day(45))).fee.state, "closed");
});

test("정산: 미리 낸 학생은 빼고, 현금에서 먼저 모자란 만큼만 저축에서 걷는다", async () => {
  const { db, classId, teacher, a, b, seats } = await setup(1000);
  const { classTaxTotals } = await import("../lib/server/services/life.ts");
  assert.ok(seats.length);
  assert.ok((await payBill(db, a, "rent", day(8))).ok);
  await applyMoney(db, { studentId: b, kind: "saving", cashDelta: -900, savingsDelta: 900 });
  const states = async () => { const m = await rentStates(db, classId, 2); return [m.get(a), m.get(b)]; };
  const { bankDesk } = await import("../lib/server/services/life.ts");
  const desk = await bankDesk(db, classId, day(8));
  assert.deepEqual([desk.totalSavings, desk.expectedInterest, desk.nextSettle], [900, 45, { week: 2, date: "2026-12-31" }], "은행원: 저축 합계와 다음 정산 때 예상 이자");
  assert.deepEqual(desk.accounts.map((s) => [s.number, s.savings, s.interest]), [[1, 0, 0], [2, 900, 45]], "학생별 저축");
  assert.equal(JSON.stringify(desk).includes(a), false, "학생 id는 싣지 않음");
  assert.equal("cash" in desk.accounts[0], false, "현금은 싣지 않음");
  assert.deepEqual(await states(), ["early", "unpaid"]);
  assert.ok((await settle(db, teacher, 2, "2026-12-31")).ok);
  assert.equal((await settle(db, teacher, 2, "2026-12-31")).ok, false, "정산은 한 번만");
  const [sa, sb] = [(await getStudent(db, a))!, (await getStudent(db, b))!];
  assert.deepEqual([sa.cash, sa.savings], [600, 0], "미리 낸 학생은 그대로");
  assert.deepEqual([sb.cash, sb.savings], [0, 630], "현금 100 + 저축 300, 남은 600의 이자 30");
  assert.equal((await bankDesk(db, classId, "2026-12-31")).nextSettle?.week, 3, "정산하면 다음 주로");
  assert.deepEqual(await states(), ["early", "settled"]);
  assert.equal((await classTaxTotals(db, classId)).rent, 800, "저축에서 낸 몫도 모인 세금에 들어감");
});
