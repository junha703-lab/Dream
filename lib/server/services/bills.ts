// 미리 내기: 학생이 주거비(세금)와 자리 선점비를 직접 낸다.
// 주거비는 주급날 정산과 같은 멱등 키(rent:주차:학생)를 써서 한 주에 두 번 나가지 않는다.
// 선점비는 자리를 옮길 때까지 맡아 두고, 쓰기 전에는 돌려받을 수 있다. 따로 표를 두지 않고 거래 기록으로 센다.
import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, seats, students, transactions, weeklySettlements } from "../db/schema.ts";
import { ECONOMY } from "../../odyssey/config.ts";
import { nextSeatChange, type VoyageDay } from "../../odyssey/calendar.ts";
import { applyMoney, MoneyError } from "./money.ts";
import { classVoyage, openFeatures, unlockRows } from "./progress.ts";
import type { Result } from "./student.ts";

export const rentKey = (week: number, studentId: string) => `rent:${week}:${studentId}`;
/** 정산에서 걷은 주거비 메모 끝. 미리 낸 것과 구별한다 */
export const SETTLED = "(정산)";
const PREPAID = "seatpre:";
const BACK = "seatback:";

/** 이 주 주거비를 이미 낸 학생들(미리 냈거나 정산에서 냄) */
export async function rentPaidStudents(db: Db, week: number, studentIds: string[]): Promise<Set<string>> {
  if (!studentIds.length) return new Set();
  const rows = await db.select({ id: transactions.studentId }).from(transactions).where(inArray(transactions.idempotencyKey, studentIds.map((id) => rentKey(week, id))));
  return new Set(rows.map((r) => r.id));
}

/** early: 미리 냄, settled: 정산 때 냄, unpaid: 아직 안 냄, no_seat: 자리가 없어 내지 않음 */
export type RentState = "early" | "settled" | "unpaid" | "no_seat";

/** 교사용: 우리 반 학생마다 이 주 주거비를 냈는지 */
export async function rentStates(db: Db, classId: string, week: number): Promise<Map<string, RentState>> {
  const list = await db.select({ id: students.id, seatId: seats.id }).from(students).leftJoin(seats, eq(seats.occupantId, students.id))
    .where(eq(students.classId, classId)).orderBy(asc(students.studentNumber));
  const paid = list.length ? await db.select({ id: transactions.studentId, memo: transactions.memo }).from(transactions)
    .where(inArray(transactions.idempotencyKey, list.map((s) => rentKey(week, s.id)))) : [];
  const memo = new Map(paid.map((p) => [p.id, p.memo]));
  return new Map(list.map((s) => [s.id, memo.has(s.id) ? (memo.get(s.id)!.endsWith(SETTLED) ? "settled" : "early") : s.seatId ? "unpaid" : "no_seat"]));
}

/** 선점비를 미리 내고 아직 쓰지 않은 학생들. 자리를 옮길 때 0꿈짜리 기록(seatfee:)을 남겨 쓴 것으로 센다 */
export async function seatFeeHolders(db: Db, studentIds: string[]): Promise<Set<string>> {
  if (!studentIds.length) return new Set();
  const held = sql<number>`sum(case when ${transactions.idempotencyKey} like ${`${PREPAID}%`} then 1 when ${transactions.idempotencyKey} like ${`${BACK}%`} then -1 when ${transactions.cashDelta} = 0 then -1 else 0 end)::int`;
  const rows = await db.select({ id: transactions.studentId, held }).from(transactions)
    .where(and(inArray(transactions.studentId, studentIds), eq(transactions.kind, "seat_fee"))).groupBy(transactions.studentId);
  return new Set(rows.filter((r) => r.held > 0).map((r) => r.id));
}

export type Bills = {
  week: number;
  /** none: 자리가 없거나 아직 내지 않는 주, due: 낼 수 있음, paid: 이번 주는 냄 */
  rent: { state: "none" | "due" | "paid"; amount: number; settled: boolean };
  /** closed: 자리 바꾸기가 모두 끝남 */
  fee: { state: "due" | "paid" | "closed"; amount: number };
};

/** 학생이 지금 낼 수 있는 돈 */
export async function myBills(db: Db, studentId: string, classId: string, voyage: VoyageDay): Promise<Bills> {
  const { week } = voyage;
  const [[room], [seat], paid, held, [settled]] = await Promise.all([
    db.select({ startDate: classrooms.startDate }).from(classrooms).where(eq(classrooms.id, classId)),
    db.select({ id: seats.id }).from(seats).where(and(eq(seats.classId, classId), eq(seats.occupantId, studentId))),
    rentPaidStudents(db, week, [studentId]),
    seatFeeHolders(db, [studentId]),
    db.select({ week: weeklySettlements.week }).from(weeklySettlements).where(and(eq(weeklySettlements.classId, classId), eq(weeklySettlements.week, week))),
  ]);
  const sailing = voyage.phase === "sailing";
  return {
    week,
    rent: { state: paid.has(studentId) ? "paid" : sailing && week >= ECONOMY.rentStartsWeek && seat ? "due" : "none", amount: ECONOMY.weeklyRent, settled: Boolean(settled) },
    fee: { state: held.has(studentId) ? "paid" : sailing && nextSeatChange(room?.startDate ?? null, voyage.date) ? "due" : "closed", amount: ECONOMY.seatClaimFee },
  };
}

export type BillOp = "rent" | "fee" | "fee_back";
export const isBillOp = (value: string): value is BillOp => ["rent", "fee", "fee_back"].includes(value);

/** 주거비 내기 · 선점비 미리 내기 · 선점비 돌려받기 */
export async function payBill(db: Db, studentId: string, op: BillOp, today: string): Promise<Result> {
  if (!openFeatures(await unlockRows(db, studentId)).has("housing")) return { ok: false, message: "아직 집·자리 메뉴가 열리지 않았어요." };
  try {
    return await db.transaction(async (raw): Promise<Result> => {
      const tx = raw as unknown as Db;
      // 두 번 눌러도 한 번만 내도록 학생 줄을 잠근 뒤에 센다
      const [s] = await tx.select({ classId: students.classId, cash: students.cash }).from(students).where(eq(students.id, studentId)).for("update");
      if (!s) return { ok: false, message: "다시 로그인해 주세요." };
      const bills = await myBills(tx, studentId, s.classId, await classVoyage(tx, s.classId, today));
      const short = (amount: number): Result => ({ ok: false, message: `현금이 ${(amount - s.cash).toLocaleString("ko-KR")}꿈 모자라요.` });
      if (op === "rent") {
        if (bills.rent.state === "paid") return { ok: false, message: "이번 주 주거비는 이미 냈어요." };
        if (bills.rent.state === "none") return { ok: false, message: `주거비는 자리가 있는 학생이 ${ECONOMY.rentStartsWeek}주차부터 내요.` };
        if (s.cash < bills.rent.amount) return short(bills.rent.amount);
        await applyMoney(tx, { studentId, kind: "rent", cashDelta: -bills.rent.amount, memo: `${bills.week}주차 주거비`, idempotencyKey: rentKey(bills.week, studentId) });
        return { ok: true };
      }
      const prefix = op === "fee" ? PREPAID : BACK;
      const n = (await tx.select({ id: transactions.id }).from(transactions).where(and(eq(transactions.studentId, studentId), like(transactions.idempotencyKey, `${prefix}%`)))).length + 1;
      if (op === "fee") {
        if (bills.fee.state === "paid") return { ok: false, message: "자리 선점비는 이미 미리 냈어요." };
        if (bills.fee.state === "closed") return { ok: false, message: "자리 바꾸기가 모두 끝나서 이제 내지 않아도 돼요." };
        if (s.cash < bills.fee.amount) return short(bills.fee.amount);
        await applyMoney(tx, { studentId, kind: "seat_fee", cashDelta: -bills.fee.amount, memo: "자리 선점비 미리 내기", idempotencyKey: `${prefix}${studentId}:${n}` });
        return { ok: true };
      }
      if (bills.fee.state !== "paid") return { ok: false, message: "돌려받을 선점비가 없어요." };
      await applyMoney(tx, { studentId, kind: "seat_fee", cashDelta: bills.fee.amount, memo: "자리 선점비 돌려받기", idempotencyKey: `${prefix}${studentId}:${n}` });
      return { ok: true };
    });
  } catch (e) {
    if (e instanceof MoneyError) return { ok: false, message: e.message };
    throw e;
  }
}
