// 출석: 평일 학교 시간에 학생이 직접 출석하면 꿈을 받는다. 따로 표를 두지 않고 거래 기록(멱등 키)으로 하루 한 번을 지킨다.
// 선생님은 오늘 출석한 학생을 보고, 실제로 오지 않은 학생의 출석을 취소(꿈 회수)할 수 있다.
import { and, asc, eq, inArray, like } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { students, transactions } from "../db/schema.ts";
import { ECONOMY, SCHOOL_UTC_OFFSET_HOURS } from "../../odyssey/config.ts";
import { isSchoolDay, schoolDate } from "../../odyssey/calendar.ts";
import { applyMoney, MoneyError } from "./money.ts";
import { classVoyage } from "./progress.ts";
import { getStudent, type Result } from "./student.ts";

const checkKey = (date: string, studentId: string) => `attend:${date}:${studentId}`;
const cancelKey = (date: string, studentId: string) => `attend-cancel:${date}:${studentId}`;

export type AttendanceState = "open" | "done" | "cancelled" | "weekend" | "closed_hours" | "not_sailing";

/** 오늘 이 학생이 출석할 수 있는지, 이미 했는지 */
export async function attendanceToday(db: Db, studentId: string, classId: string, now: Date = new Date()): Promise<{ state: AttendanceState; reward: number }> {
  const date = schoolDate(now);
  const keys = await db.select({ key: transactions.idempotencyKey }).from(transactions)
    .where(and(eq(transactions.studentId, studentId), inArray(transactions.idempotencyKey, [checkKey(date, studentId), cancelKey(date, studentId)])));
  const has = new Set(keys.map((k) => k.key));
  const reward = ECONOMY.attendanceReward;
  if (has.has(cancelKey(date, studentId))) return { state: "cancelled", reward };
  if (has.has(checkKey(date, studentId))) return { state: "done", reward };
  if ((await classVoyage(db, classId, date)).phase !== "sailing") return { state: "not_sailing", reward };
  if (!isSchoolDay(date)) return { state: "weekend", reward };
  const hour = (now.getUTCHours() + SCHOOL_UTC_OFFSET_HOURS) % 24;
  if (hour < ECONOMY.attendanceHours.from || hour >= ECONOMY.attendanceHours.to) return { state: "closed_hours", reward };
  return { state: "open", reward };
}

export async function checkIn(db: Db, studentId: string, now: Date = new Date()): Promise<Result<{ reward: number }>> {
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const { state, reward } = await attendanceToday(db, studentId, student.classId, now);
  const why: Record<Exclude<AttendanceState, "open">, string> = {
    done: "오늘은 이미 출석했어요.",
    cancelled: "오늘 출석은 선생님이 취소했어요. 선생님께 여쭤 보세요.",
    weekend: "출석은 학교 오는 날(주말·공휴일 빼고)에만 해요.",
    closed_hours: `출석은 학교 시간(${ECONOMY.attendanceHours.from}시~${ECONOMY.attendanceHours.to}시)에만 할 수 있어요.`,
    not_sailing: "아직 항해가 시작되지 않았어요.",
  };
  if (state !== "open") return { ok: false, message: why[state] };
  const date = schoolDate(now);
  await db.transaction(async (tx) => {
    await applyMoney(tx as unknown as Db, { studentId, kind: "attendance", cashDelta: reward, memo: `${date.slice(5).replace("-", "/")} 출석`, idempotencyKey: checkKey(date, studentId) });
  });
  return { ok: true, reward };
}

/** 선생님용: 오늘 우리 반 출석 */
export async function classAttendance(db: Db, classId: string, date: string) {
  const list = await db.select({ id: students.id, number: students.studentNumber, name: students.displayName }).from(students)
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"))).orderBy(asc(students.studentNumber));
  const keys = list.length ? await db.select({ key: transactions.idempotencyKey }).from(transactions)
    .where(inArray(transactions.idempotencyKey, list.flatMap((s) => [checkKey(date, s.id), cancelKey(date, s.id)]))) : [];
  const has = new Set(keys.map((k) => k.key));
  return list.map((s) => ({ ...s, present: has.has(checkKey(date, s.id)) && !has.has(cancelKey(date, s.id)), cancelled: has.has(cancelKey(date, s.id)) }));
}

/** 선생님용: 오지 않은 학생의 출석을 취소하고 받은 꿈을 되돌린다 */
export async function cancelAttendance(db: Db, classId: string, studentId: string, date: string): Promise<Result> {
  const [s] = await db.select({ id: students.id }).from(students).where(and(eq(students.id, studentId), eq(students.classId, classId)));
  if (!s) return { ok: false, message: "우리 반 학생이 아니에요." };
  const [row] = await db.select({ cashDelta: transactions.cashDelta }).from(transactions).where(eq(transactions.idempotencyKey, checkKey(date, studentId)));
  if (!row) return { ok: false, message: "이 날 출석 기록이 없어요." };
  try {
    const done = await db.transaction(async (tx) => applyMoney(tx as unknown as Db, { studentId, kind: "attendance", cashDelta: -row.cashDelta, memo: `${date.slice(5).replace("-", "/")} 출석 취소`, idempotencyKey: cancelKey(date, studentId) }));
    return done ? { ok: true } : { ok: false, message: "이미 취소했어요." };
  } catch (e) {
    if (e instanceof MoneyError) return { ok: false, message: "학생 현금이 부족해서 되돌릴 수 없어요. 선생님 조정으로 처리해 주세요." };
    throw e;
  }
}

/** 이 학생이 출석한 날(취소한 날 빼고) */
export async function attendedDates(db: Db, studentId: string): Promise<Set<string>> {
  const [rows, cancels] = await Promise.all([db.select({ key: transactions.idempotencyKey }).from(transactions)
    .where(and(eq(transactions.studentId, studentId), inArray(transactions.kind, ["attendance"]))),
  db.select({ key: transactions.idempotencyKey }).from(transactions)
    .where(and(eq(transactions.studentId, studentId), like(transactions.idempotencyKey, "attend-cancel:%")))]);
  const cancelled = new Set(cancels.map((r) => (r.key ?? "").split(":")[1]));
  return new Set(rows.map((r) => (r.key ?? "").split(":")[1]).filter((d) => d && d.startsWith("20") && !cancelled.has(d)));
}
