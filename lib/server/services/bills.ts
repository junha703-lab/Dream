// 주거비(세금)와 자리 선점비. 학생이 미리 내거나, 주거비는 선생님이 주급날부터 버튼으로 한꺼번에 걷는다(정산은 걷지 않는다).
// 미리 낸 것과 걷은 것이 같은 멱등 키(rent:주차:학생)를 써서 한 주에 두 번 나가지 않는다.
// 선점비는 자리를 옮길 때까지 맡아 두고, 쓰기 전에는 돌려받을 수 있다. 따로 표를 두지 않고 거래 기록으로 센다.
import { and, asc, eq, inArray, isNull, like, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, seats, students, teacherFlags, transactions } from "../db/schema.ts";
import { ECONOMY, PROGRAM_WEEKS } from "../../odyssey/config.ts";
import { koreanDate, nextSeatChange, weekDates, type VoyageDay } from "../../odyssey/calendar.ts";
import { applyMoney, MoneyError } from "./money.ts";
import { classVoyage, openFeatures, unlockRows } from "./progress.ts";
import type { Result } from "./student.ts";

export const rentKey = (week: number, studentId: string) => `rent:${week}:${studentId}`;
const PREPAID = "seatpre:";
const BACK = "seatback:";

/** 선생님이 걷은 기록은 메모 끝으로 구별한다 */
const COLLECTED = "주거비 걷기";
const shortKey = (week: number, studentId: string) => `rent_shortage:${week}:${studentId}`;
/** 주거비를 냈으면 '못 낸 학생' 알림을 거둔다 */
const clearShort = (tx: Db, week: number, studentId: string) => tx.update(teacherFlags).set({ resolvedAt: new Date() }).where(and(eq(teacherFlags.sourceKey, shortKey(week, studentId)), isNull(teacherFlags.resolvedAt)));

/** 이 주 주거비를 이미 낸 학생들(미리 냈거나 선생님이 걷음) */
export async function rentPaidStudents(db: Db, week: number, studentIds: string[]): Promise<Set<string>> {
  if (!studentIds.length) return new Set();
  const rows = await db.select({ id: transactions.studentId }).from(transactions).where(inArray(transactions.idempotencyKey, studentIds.map((id) => rentKey(week, id))));
  return new Set(rows.map((r) => r.id));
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
  rent: { state: "none" | "due" | "paid"; amount: number };
  /** closed: 자리 바꾸기가 모두 끝남 */
  fee: { state: "due" | "paid" | "closed"; amount: number };
};

/** 학생이 지금 낼 수 있는 돈 */
export async function myBills(db: Db, studentId: string, classId: string, voyage: VoyageDay): Promise<Bills> {
  const { week } = voyage;
  const [[room], [seat], paid, held] = await Promise.all([
    db.select({ startDate: classrooms.startDate }).from(classrooms).where(eq(classrooms.id, classId)),
    db.select({ id: seats.id }).from(seats).where(and(eq(seats.classId, classId), eq(seats.occupantId, studentId))),
    rentPaidStudents(db, week, [studentId]),
    seatFeeHolders(db, [studentId]),
  ]);
  const sailing = voyage.phase === "sailing";
  return {
    week,
    rent: { state: paid.has(studentId) ? "paid" : sailing && week >= ECONOMY.rentStartsWeek && seat ? "due" : "none", amount: ECONOMY.weeklyRent },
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
        await clearShort(tx, bills.week, studentId);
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

// ── 선생님: 주거비 걷기 ───────────────────────────────

/** 이 주 주거비를 걷을 수 있는 날(그 주 마지막 등교일)부터 걷는다 */
export const rentDay = (startDate: string, week: number) => weekDates(startDate, week).payday;

/** 지금 걷을 수 있는 가장 가까운 주차. 아직 없으면 null */
export function latestRentWeek(startDate: string | null, today: string): number | null {
  if (!startDate) return null;
  for (let week = PROGRAM_WEEKS; week >= ECONOMY.rentStartsWeek; week -= 1) if (rentDay(startDate, week) <= today) return week;
  return null;
}

export type RentRow = {
  id: string; number: number; name: string; cash: number;
  /** self: 학생이 직접 냄, collected: 선생님이 걷음, due: 걷을 수 있음, short: 현금이 모자람, no_seat: 자리가 없어 내지 않음 */
  state: "self" | "collected" | "due" | "short" | "no_seat";
};

/** 우리 반 학생마다 이 주 주거비를 냈는지. 테스트 계정은 뺀다 */
export async function rentBoard(db: Db, classId: string, week: number): Promise<RentRow[]> {
  const list = await db.select({ id: students.id, number: students.studentNumber, name: students.displayName, cash: students.cash, seatId: seats.id })
    .from(students).leftJoin(seats, eq(seats.occupantId, students.id))
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false))).orderBy(asc(students.studentNumber));
  const paid = list.length ? await db.select({ id: transactions.studentId, memo: transactions.memo }).from(transactions)
    .where(inArray(transactions.idempotencyKey, list.map((s) => rentKey(week, s.id)))) : [];
  const memo = new Map(paid.map((p) => [p.id, p.memo]));
  return list.map(({ seatId, ...s }) => ({
    ...s,
    state: memo.has(s.id) ? (memo.get(s.id)?.endsWith(COLLECTED) ? "collected" : "self") : !seatId ? "no_seat" : s.cash >= ECONOMY.weeklyRent ? "due" : "short",
  }));
}

/** 아직 내지 않은 학생에게서 한꺼번에 걷는다. 여러 번 눌러도 이미 낸 학생은 건너뛰고, 현금이 모자란 학생은 걷지 않고 알림에 남긴다 */
export async function collectRent(db: Db, classId: string, startDate: string | null, week: number, today: string): Promise<Result<{ collected: number; short: number; already: number }>> {
  if (!startDate || !Number.isInteger(week) || week < ECONOMY.rentStartsWeek || week > PROGRAM_WEEKS) return { ok: false, message: `주거비는 ${ECONOMY.rentStartsWeek}주차부터 걷어요.` };
  if (rentDay(startDate, week) > today) return { ok: false, message: `${week}주차 주거비는 ${koreanDate(rentDay(startDate, week))}부터 걷을 수 있어요.` };
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    // 두 번 눌리거나 학생이 같은 때에 내도 한 번만 걷도록 학생 줄을 잠근 뒤에 센다
    await tx.select({ id: students.id }).from(students).where(eq(students.classId, classId)).orderBy(asc(students.id)).for("update");
    const rows = await rentBoard(tx, classId, week);
    let collected = 0; let short = 0;
    for (const s of rows) {
      if (s.state === "due" && await applyMoney(tx, { studentId: s.id, kind: "rent", cashDelta: -ECONOMY.weeklyRent, memo: `${week}주차 ${COLLECTED}`, idempotencyKey: rentKey(week, s.id) })) {
        collected += 1;
        await clearShort(tx, week, s.id);
      } else if (s.state === "short") {
        short += 1;
        await tx.insert(teacherFlags).values({ classId, studentId: s.id, kind: "rent_shortage", sourceKey: shortKey(week, s.id), message: `${s.name}: ${week}주차 주거비를 낼 현금이 부족해요.` }).onConflictDoNothing();
      }
    }
    return { ok: true as const, collected, short, already: rows.filter((s) => s.state === "self" || s.state === "collected").length };
  });
}
