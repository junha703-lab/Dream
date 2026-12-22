// 생활 규칙: 회복 기록, 과태료(공동체기금으로), 선생님 옆자리, 안전한 한 주 보너스.
// 교사 함수는 교사의 학급 ID만 받는다. 학생에게는 자기 기록만 보인다(지갑 기록).
import { and, asc, desc, eq, inArray, like } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Db } from "../db/client.ts";
import { TEACHER_SEAT } from "../../odyssey/config.ts";
import { communityGoals, seatRequests, seats, students, transactions } from "../db/schema.ts";
import { CONDUCT, isBehavior, isFineAmount, kstDate, timeoutEndsAtSettle, type ConductAction } from "../../odyssey/conduct.ts";
import { applyMoney, MoneyError } from "./money.ts";
import { classVoyage } from "./progress.ts";
import { refreshGoal } from "./world.ts";
import type { Result } from "./student.ts";

const RECORD_KINDS = ["conduct", "fine"];

/** 기록 키에 넣어 둔 주차: conduct:주차:… / fine:목표:주차:… / safeweek:주차:… */
export function weekOfKey(kind: string, key: string | null): number | null {
  const parts = (key ?? "").split(":");
  const n = Number(kind === "fine" ? parts[2] : parts[1]);
  return Number.isInteger(n) ? n : null;
}

/** 학생이 잠시 비워 둔 원래 자리: 자리 ID → 학생 ID */
export async function heldSeats(db: Db, classId: string): Promise<Map<string, string>> {
  const rows = await db.select({ seatId: seatRequests.seatId, studentId: seatRequests.studentId }).from(seatRequests)
    .where(and(eq(seatRequests.classId, classId), eq(seatRequests.status, "timeout")));
  return new Map(rows.map((r) => [r.seatId, r.studentId]));
}

async function classStudent(db: Db, classId: string, studentId: string) {
  const [s] = await db.select({ id: students.id, name: students.displayName }).from(students)
    .where(and(eq(students.id, studentId), eq(students.classId, classId), eq(students.accountStatus, "active")));
  return s ?? null;
}

export async function recordConduct(db: Db, classId: string, input: { studentId: string; behavior: string; action: ConductAction; memo: string; amount?: number; seatId?: string }, today: string): Promise<Result<{ message: string }>> {
  const { week } = await classVoyage(db, classId, today);
  const student = await classStudent(db, classId, input.studentId);
  if (!student) return { ok: false, message: "학생을 다시 골라 주세요." };
  if (!isBehavior(input.behavior)) return { ok: false, message: "어떤 일이었는지 골라 주세요." };
  const memo = input.memo.trim().slice(0, 80);
  const head = memo ? `${input.behavior} · ${memo}` : input.behavior;
  if (input.action === "note") {
    await db.transaction(async (raw) => { await applyMoney(raw as unknown as Db, { studentId: student.id, kind: "conduct", memo: `${head} (회복하기)`, idempotencyKey: `conduct:${week}:${randomUUID()}` }); });
    return { ok: true, message: `${student.name} 학생의 생활 기록을 남겼어요.` };
  }
  if (input.action === "fine") {
    const amount = Number(input.amount);
    if (!isFineAmount(amount)) return { ok: false, message: "과태료 금액을 골라 주세요." };
    try {
      const toGoal = await db.transaction(async (raw) => {
        const tx = raw as unknown as Db;
        const [goal] = await tx.select({ id: communityGoals.id, title: communityGoals.title }).from(communityGoals)
          .where(and(eq(communityGoals.classId, classId), eq(communityGoals.status, "active"))).for("update");
        await applyMoney(tx, { studentId: student.id, kind: "fine", cashDelta: -amount, memo: `${head} → ${goal ? `공동체기금 · ${goal.title}` : "학급 금고"}`, idempotencyKey: `fine:${goal?.id ?? "none"}:${week}:${randomUUID()}` });
        if (goal) await refreshGoal(tx, classId);
        return goal?.title ?? null;
      });
      return { ok: true, message: `${student.name} 학생에게 과태료 ${amount}꿈을 받았어요. ${toGoal ? `공동체기금(${toGoal})에 더해졌어요.` : "모으는 공동체기금 목표가 없어서 학급 금고에 모였어요."}` };
    } catch (error) {
      if (error instanceof MoneyError) return { ok: false, message: `${student.name} 학생의 현금이 ${amount}꿈보다 적어요. 선생님 옆자리를 골라 주세요.` };
      throw error;
    }
  }
  if (input.action === "seat") {
    const moved = await startTimeout(db, classId, student.id, input.seatId ?? "");
    if (!moved.ok) return moved;
    await db.transaction(async (raw) => { await applyMoney(raw as unknown as Db, { studentId: student.id, kind: "conduct", memo: `${head} (선생님 옆자리 · 다음 주급날까지)`, idempotencyKey: `conduct:${week}:${randomUUID()}` }); });
    return { ok: true, message: `${student.name} 학생을 선생님 옆자리로 옮겼어요. 원래 자리는 비워 두고, 다음 주급날 정산 때 돌아가요.` };
  }
  return { ok: false, message: "무엇을 할지 골라 주세요." };
}

/** 선생님 옆자리로 옮긴다. 원래 자리는 비워 두고(다른 친구가 못 가져감) 주급날에 돌아간다 */
export async function startTimeout(db: Db, classId: string, studentId: string, targetSeatId: string): Promise<Result> {
  const list = await db.select({ id: seats.id, label: seats.label, occupantId: seats.occupantId }).from(seats).where(eq(seats.classId, classId));
  const original = list.find((s) => s.occupantId === studentId);
  if (!original) return { ok: false, message: "이 학생은 아직 자리가 없어요. 자리를 먼저 정해 주세요." };
  const target = list.find((s) => s.id === targetSeatId);
  if (!target) return { ok: false, message: "옮길 자리를 골라 주세요." };
  if (target.occupantId) return { ok: false, message: "비어 있는 자리를 골라 주세요." };
  const held = await heldSeats(db, classId);
  if (held.has(target.id)) return { ok: false, message: "다른 친구가 잠시 비워 둔 자리예요." };
  if ([...held.values()].includes(studentId)) return { ok: false, message: "이미 선생님 옆자리에 있어요." };
  await db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    await tx.update(seatRequests).set({ status: "cancelled", reviewedAt: new Date() }).where(and(eq(seatRequests.studentId, studentId), inArray(seatRequests.status, ["pending", "reserved"])));
    await tx.update(seats).set({ occupantId: null }).where(eq(seats.id, original.id));
    await tx.update(seats).set({ occupantId: studentId }).where(eq(seats.id, target.id));
    await tx.insert(seatRequests).values({ classId, studentId, seatId: original.id, status: "timeout" });
  });
  return { ok: true };
}

/** 원래 자리로 돌려보낸다. studentId가 없으면 정산 당일 전에 옮긴 학생 모두(주급날 정산에서 부른다) */
export async function endTimeouts(db: Db, classId: string, opts: { studentId?: string; settleDay?: string } = {}): Promise<number> {
  const rows = await db.select({ id: seatRequests.id, studentId: seatRequests.studentId, seatId: seatRequests.seatId, createdAt: seatRequests.createdAt, occupantId: seats.occupantId })
    .from(seatRequests).innerJoin(seats, eq(seats.id, seatRequests.seatId))
    .where(and(eq(seatRequests.classId, classId), eq(seatRequests.status, "timeout"), ...(opts.studentId ? [eq(seatRequests.studentId, opts.studentId)] : [])));
  const due = rows.filter((r) => !opts.settleDay || timeoutEndsAtSettle(kstDate(r.createdAt), opts.settleDay));
  for (const r of due) {
    if (!r.occupantId) {
      await db.update(seats).set({ occupantId: null }).where(and(eq(seats.classId, classId), eq(seats.occupantId, r.studentId)));
      await db.update(seats).set({ occupantId: r.studentId }).where(eq(seats.id, r.seatId));
    }
    await db.update(seatRequests).set({ status: "returned", reviewedAt: new Date() }).where(eq(seatRequests.id, r.id));
  }
  return due.length;
}

/** 한 주 동안 위험한 일이 없었을 때 반 전체에 보너스. 같은 주는 한 번만 */
export async function giveSafeWeekBonus(db: Db, classId: string, today: string): Promise<Result<{ given: number; week: number }>> {
  const { week } = await classVoyage(db, classId, today);
  const list = await db.select({ id: students.id }).from(students).where(and(eq(students.classId, classId), eq(students.accountStatus, "active")));
  let given = 0;
  await db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    for (const s of list) if (await applyMoney(tx, { studentId: s.id, kind: "safety_bonus", cashDelta: CONDUCT.safeWeekBonus, memo: `${week}주차 안전한 한 주`, idempotencyKey: `safeweek:${week}:${s.id}` })) given += 1;
  });
  if (!given) return { ok: false, message: `${week}주차 보너스는 이미 줬어요.` };
  return { ok: true, given, week };
}

/** 교사용 생활 화면 */
export async function conductBoard(db: Db, classId: string, today: string) {
  const { week } = await classVoyage(db, classId, today);
  const people = await db.select({ id: students.id, name: students.displayName, number: students.studentNumber, cash: students.cash }).from(students)
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"))).orderBy(asc(students.studentNumber));
  const ids = people.map((p) => p.id);
  const records = ids.length ? await db.select({ id: transactions.id, studentId: transactions.studentId, kind: transactions.kind, cashDelta: transactions.cashDelta, memo: transactions.memo, key: transactions.idempotencyKey, createdAt: transactions.createdAt })
    .from(transactions).where(and(inArray(transactions.studentId, ids), inArray(transactions.kind, RECORD_KINDS))).orderBy(desc(transactions.createdAt)) : [];
  const weekCount = new Map<string, number>();
  const thisWeek = records.filter((r) => weekOfKey(r.kind, r.key) === week);
  for (const r of thisWeek) weekCount.set(r.studentId, (weekCount.get(r.studentId) ?? 0) + 1);
  const seatRows = await db.select({ id: seats.id, label: seats.label, kind: seats.kind, occupantId: seats.occupantId }).from(seats).where(eq(seats.classId, classId)).orderBy(asc(seats.sortOrder), asc(seats.label));
  const held = await heldSeats(db, classId);
  const name = new Map(people.map((p) => [p.id, p]));
  const timeouts = [...held.entries()].map(([seatId, studentId]) => ({
    studentId, name: name.get(studentId)?.name ?? "", original: seatRows.find((s) => s.id === seatId)?.label ?? "",
    now: seatRows.find((s) => s.occupantId === studentId)?.label ?? "자리 없음",
  }));
  const [bonus] = ids.length ? await db.select({ id: transactions.id }).from(transactions).where(and(eq(transactions.kind, "safety_bonus"), inArray(transactions.studentId, ids), like(transactions.idempotencyKey, `safeweek:${week}:%`))).limit(1) : [];
  return {
    week,
    people: people.map((p) => ({ ...p, thisWeek: weekCount.get(p.id) ?? 0, hasSeat: seatRows.some((s) => s.occupantId === p.id), inTimeout: [...held.values()].includes(p.id) })),
    /** 선생님 옆자리가 비어 있으면 맨 앞에 */
    emptySeats: seatRows.filter((s) => !s.occupantId && !held.has(s.id)).sort((x, y) => Number(y.kind === TEACHER_SEAT.kind) - Number(x.kind === TEACHER_SEAT.kind)),
    timeouts,
    recent: records.slice(0, 20).map((r) => ({ id: r.id, studentId: r.studentId, kind: r.kind, cashDelta: r.cashDelta, memo: r.memo, createdAt: r.createdAt, name: name.get(r.studentId)?.name ?? "", number: name.get(r.studentId)?.number ?? 0 })),
    weekRecords: thisWeek.length,
    bonusGiven: Boolean(bonus),
  };
}

/** 학생 화면: 내가 선생님 옆자리에 있는지 */
export async function myTimeout(db: Db, studentId: string): Promise<{ original: string } | null> {
  const [row] = await db.select({ label: seats.label }).from(seatRequests).innerJoin(seats, eq(seats.id, seatRequests.seatId))
    .where(and(eq(seatRequests.studentId, studentId), eq(seatRequests.status, "timeout")));
  return row ? { original: row.label } : null;
}
