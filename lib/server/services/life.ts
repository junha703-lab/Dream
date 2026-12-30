// 2단계 생활: 자리·주거비, 일자리 공고, 은행원 창구.
// 학생 함수는 로그인한 학생 ID만, 교사 함수는 교사의 학급 ID만 받는다. 학생 화면에는 다른 학생의 이름·금액을 싣지 않는다.
import { and, asc, count, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, competencyEvents, featureUnlocks, jobs, postingApplications, postings, seatRequests, seats, studentProgress, students, transactions, weeklySettlements, workPhotos } from "../db/schema.ts";
import { TASKS } from "../../odyssey/tasks.ts";
import { ECONOMY, JOB_WORLDS, PROGRAM_WEEKS, SEAT_KINDS, TEACHER_SEAT, isSeatKind, type SeatKind } from "../../odyssey/config.ts";
import { checkApply, checkPosting, slotsLeft, type PostingInput } from "../../odyssey/life.ts";
import { weeklyInterest } from "../../odyssey/economy.ts";
import { layoutLabels, layoutOrder, shuffleSeating, type LayoutCell } from "../../odyssey/seat-layout.ts";
import { randomInt } from "node:crypto";
import { koreanDate, nextSeatChange, schoolDate, weekDates } from "../../odyssey/calendar.ts";
import { classVoyage, openFeatures, syncUnlocks, unlockRows } from "./progress.ts";
import { applyMoney } from "./money.ts";
import { seatFeeHolders } from "./bills.ts";
import { getStudent, type Result } from "./student.ts";
import { heldSeats } from "./conduct.ts";
import { checkPhoto, savePhoto } from "./photos.ts";

const hasFeature = async (db: Db, studentId: string, feature: "housing" | "job_board" | "bank") => openFeatures(await unlockRows(db, studentId)).has(feature);

// ── 자리 ──────────────────────────────────────────────

/** 교사용: 이름까지 보이는 자리 목록 */
export async function classSeats(db: Db, classId: string) {
  const claimed = await claimedSeatIds(db, classId);
  const rows = await db.select({ id: seats.id, label: seats.label, kind: seats.kind, rent: sql<number>`${ECONOMY.weeklyRent}::int`, occupantId: seats.occupantId, sortOrder: seats.sortOrder, occupantName: students.displayName, occupantNumber: students.studentNumber })
    .from(seats).leftJoin(students, eq(students.id, seats.occupantId))
    .where(eq(seats.classId, classId)).orderBy(asc(seats.sortOrder), asc(seats.label));
  const held = await heldSeats(db, classId);
  const timeoutStudents = new Set(held.values());
  return rows.map((r) => ({ ...r, claimed: claimed.has(r.id), held: held.has(r.id), timeout: Boolean(r.occupantId && timeoutStudents.has(r.occupantId)) }));
}

/** 선점비를 내고 옮겨 와서 지금도 앉아 있는 자리(무작위 배치에서 빼는 자리) */
export async function claimedSeatIds(db: Db, classId: string): Promise<Set<string>> {
  const rows = await db.select({ seatId: seats.id }).from(seatRequests)
    .innerJoin(seats, and(eq(seats.id, seatRequests.seatId), eq(seats.occupantId, seatRequests.studentId)))
    .where(and(eq(seatRequests.classId, classId), eq(seatRequests.status, "approved")));
  return new Set(rows.map((r) => r.seatId));
}

/** 교사용 무작위 배치: 선점한 학생은 그대로, 나머지 학생은 남은 자리에 무작위로. 예약한 이동이 남아 있으면 하지 않는다 */
export async function randomSeating(db: Db, classId: string, random: () => number = () => randomInt(0, 2 ** 32) / 2 ** 32): Promise<Result<{ placed: number; kept: number; unseated: number }>> {
  const [waiting] = await db.select({ id: seatRequests.id }).from(seatRequests).where(and(eq(seatRequests.classId, classId), eq(seatRequests.status, "reserved")));
  if (waiting) return { ok: false, message: "옮기기로 한 자리 예약이 남아 있어요. 선점 자리를 먼저 옮긴 뒤 섞어 주세요." };
  const list = await db.select({ id: seats.id, occupantId: seats.occupantId }).from(seats).where(and(eq(seats.classId, classId), ne(seats.kind, TEACHER_SEAT.kind)));
  if (!list.length) return { ok: false, message: "먼저 자리를 만들어 주세요." };
  const claimed = await claimedSeatIds(db, classId);
  // 선생님 옆자리 학생과 그 학생이 비워 둔 원래 자리도 그대로 둔다
  const held = await heldSeats(db, classId);
  const timeoutStudents = new Set(held.values());
  const keep = (s: { id: string; occupantId: string | null }) => claimed.has(s.id) || held.has(s.id) || Boolean(s.occupantId && timeoutStudents.has(s.occupantId));
  const keptStudents = new Set([...list.filter((s) => keep(s) && s.occupantId).map((s) => s.occupantId!), ...timeoutStudents]);
  const people = await db.select({ id: students.id }).from(students)
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false))).orderBy(asc(students.studentNumber));
  const movers = people.map((p) => p.id).filter((id) => !keptStudents.has(id));
  const open = list.filter((s) => !keep(s)).map((s) => s.id);
  if (!movers.length) return { ok: false, message: "섞을 학생이 없어요." };
  if (!open.length) return { ok: false, message: "남은 자리가 없어요." };
  const plan = shuffleSeating(open, movers, random);
  await db.transaction(async (tx) => {
    await tx.update(seats).set({ occupantId: null }).where(inArray(seats.id, open));
    for (const p of plan) await tx.update(seats).set({ occupantId: p.studentId }).where(eq(seats.id, p.seatId));
  });
  return { ok: true, placed: plan.length, kept: keptStudents.size, unseated: movers.length - plan.length };
}

/** 자리 바꾸는 날(3·5·7주차 월요일)에만: 선점한 학생을 먼저 옮기고, 나머지 학생을 무작위로 앉힌다 */
export async function changeSeats(db: Db, classId: string, startDate: string | null, today: string, random?: () => number): Promise<Result<{ moved: number; returned: number; placed: number; kept: number; unseated: number }>> {
  const next = nextSeatChange(startDate, today);
  if (!next?.isToday) return { ok: false, message: next ? `오늘은 자리를 바꾸는 날이 아니에요. 다음은 ${next.week}주차 ${koreanDate(next.date)}이에요.` : "자리 바꾸기 세 번이 모두 끝났어요." };
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const moves = await applySeatMoves(tx, classId);
    const mixed = await randomSeating(tx, classId, random);
    if (!mixed.ok && !moves.moved) return mixed;
    return { ok: true as const, ...moves, placed: mixed.ok ? mixed.placed : 0, kept: mixed.ok ? mixed.kept : moves.moved, unseated: mixed.ok ? mixed.unseated : 0 };
  });
}

/** 학생용: 누가 앉았는지는 숨기고 "사용 중"만 */
export async function seatMap(db: Db, studentId: string, classId: string) {
  const [rows, open, held, claimed] = await Promise.all([db.select({ id: seats.id, label: seats.label, kind: seats.kind, rent: sql<number>`${ECONOMY.weeklyRent}::int`, occupantId: seats.occupantId, sortOrder: seats.sortOrder })
    .from(seats).where(eq(seats.classId, classId)).orderBy(asc(seats.sortOrder), asc(seats.label)),
  db.select({ studentId: seatRequests.studentId, seatId: seatRequests.seatId, status: seatRequests.status }).from(seatRequests)
    .where(and(eq(seatRequests.classId, classId), inArray(seatRequests.status, ["pending", "reserved"]))),
  heldSeats(db, classId), claimedSeatIds(db, classId)]);
  const pending = open.find((r) => r.studentId === studentId);
  const reservedByOthers = new Set([...open.filter((r) => r.status === "reserved" && r.studentId !== studentId).map((r) => r.seatId), ...[...held].filter(([, who]) => who !== studentId).map(([seatId]) => seatId)]);
  return {
    seats: rows.map((s) => ({ id: s.id, label: s.label, kind: s.kind, rent: s.rent, sortOrder: s.sortOrder, taken: Boolean(s.occupantId) || reservedByOthers.has(s.id), mine: s.occupantId === studentId,
      /** 신청할 수 있는 자리. 친구가 앉아 있어도 되지만, 선점비를 내고 앉은 자리와 예약·비워 둔 자리는 안 된다 */
      claimable: s.occupantId !== studentId && s.kind !== TEACHER_SEAT.kind && !claimed.has(s.id) && !reservedByOthers.has(s.id) })),
    mine: rows.find((s) => s.occupantId === studentId) ?? null,
    pendingSeatId: pending?.seatId ?? null,
    /** reserved: 선생님이 확인해서 자리 바꾸는 날에 옮김 */
    pendingStatus: (pending?.status ?? null) as "pending" | "reserved" | null,
  };
}

export async function createSeats(db: Db, classId: string, list: { label: string; kind: SeatKind }[]): Promise<Result<{ created: number; skipped: string[] }>> {
  if (!list.length) return { ok: false, message: "만들 자리를 적어 주세요." };
  const existing = new Set((await db.select({ label: seats.label }).from(seats).where(eq(seats.classId, classId))).map((r) => r.label));
  const [{ n }] = await db.select({ n: count() }).from(seats).where(eq(seats.classId, classId));
  const fresh = list.filter((s) => !existing.has(s.label));
  if (n + fresh.length > 60) return { ok: false, message: "자리는 60개까지 만들 수 있어요." };
  if (fresh.length) {
    await db.insert(seats).values(fresh.map((s, i) => ({ classId, label: s.label, kind: s.kind, weeklyRent: SEAT_KINDS[s.kind].rent, sortOrder: n + i })));
  }
  return { ok: true, created: fresh.length, skipped: list.filter((s) => existing.has(s.label)).map((s) => s.label) };
}

/** 배치도대로 자리를 새로 만든다. 학생이 앉은 자리가 있으면 바꾸지 않는다(학생이 갑자기 자리를 잃지 않게) */
export async function replaceSeatsWithLayout(db: Db, classId: string, cells: LayoutCell[]): Promise<Result<{ created: number }>> {
  if (!cells.length) return { ok: false, message: "자리를 하나 이상 놓아 주세요." };
  const [{ n }] = await db.select({ n: count() }).from(seats).where(and(eq(seats.classId, classId), sql`${seats.occupantId} is not null`));
  if (n) return { ok: false, message: `학생이 앉아 있는 자리가 ${n}개 있어요. 배치도를 바꾸려면 먼저 자리를 모두 비워 주세요.` };
  const labels = layoutLabels(cells);
  await db.transaction(async (tx) => {
    await tx.delete(seats).where(and(eq(seats.classId, classId), ne(seats.kind, TEACHER_SEAT.kind)));
    await tx.insert(seats).values(cells.map((c, i) => ({ classId, label: labels[i], kind: c.kind, weeklyRent: SEAT_KINDS[c.kind].rent, sortOrder: layoutOrder(c.row, c.col) })));
  });
  return { ok: true, created: cells.length };
}

/** 칠판 왼쪽에 선생님 옆자리를 하나 놓는다. 이미 있으면 그대로 둔다 */
export async function addTeacherSeat(db: Db, classId: string): Promise<Result> {
  const made = await db.insert(seats).values({ classId, label: TEACHER_SEAT.label, kind: TEACHER_SEAT.kind, weeklyRent: ECONOMY.weeklyRent, sortOrder: 0 }).onConflictDoNothing().returning({ id: seats.id });
  return made.length ? { ok: true } : { ok: false, message: "선생님 옆자리가 이미 있어요." };
}

export async function deleteSeat(db: Db, classId: string, seatId: string): Promise<Result> {
  const [seat] = await db.select().from(seats).where(and(eq(seats.id, seatId), eq(seats.classId, classId)));
  if (!seat) return { ok: false, message: "우리 반 자리가 아니에요." };
  if (seat.occupantId) return { ok: false, message: "누군가 앉아 있는 자리는 지울 수 없어요. 먼저 비워 주세요." };
  await db.delete(seats).where(eq(seats.id, seatId));
  return { ok: true };
}

export async function setSeatKind(db: Db, classId: string, seatId: string, kind: string): Promise<Result> {
  if (!isSeatKind(kind)) return { ok: false, message: "자리 종류를 골라 주세요." };
  const updated = await db.update(seats).set({ kind, weeklyRent: SEAT_KINDS[kind].rent }).where(and(eq(seats.id, seatId), eq(seats.classId, classId), ne(seats.kind, TEACHER_SEAT.kind))).returning({ id: seats.id });
  return updated.length ? { ok: true } : { ok: false, message: "우리 반 자리가 아니에요." };
}

/** 교사가 바로 배정하거나(studentId) 비운다(null). 학생이 다른 자리에 있었으면 옮긴다. */
export async function assignSeat(db: Db, classId: string, seatId: string, studentId: string | null): Promise<Result> {
  const [seat] = await db.select().from(seats).where(and(eq(seats.id, seatId), eq(seats.classId, classId)));
  if (!seat) return { ok: false, message: "우리 반 자리가 아니에요." };
  if (seat.kind === TEACHER_SEAT.kind) return { ok: false, message: "선생님 옆자리는 생활 규칙 화면에서 옮겨 주세요." };
  const heldBy = (await heldSeats(db, classId)).get(seatId);
  if (heldBy && heldBy !== studentId) return { ok: false, message: "선생님 옆자리에 간 친구가 잠시 비워 둔 자리예요. 생활 화면에서 먼저 돌려보내 주세요." };
  if (studentId) {
    const [s] = await db.select({ id: students.id }).from(students).where(and(eq(students.id, studentId), eq(students.classId, classId)));
    if (!s) return { ok: false, message: "우리 반 학생이 아니에요." };
  }
  await db.transaction(async (tx) => {
    if (seat.occupantId && seat.occupantId !== studentId) await tx.update(seats).set({ occupantId: null }).where(eq(seats.id, seatId));
    if (studentId) {
      await tx.update(seats).set({ occupantId: null }).where(and(eq(seats.occupantId, studentId), ne(seats.id, seatId)));
      await tx.update(seats).set({ occupantId: studentId }).where(eq(seats.id, seatId));
      await tx.update(seatRequests).set({ status: "cancelled", reviewedAt: new Date() }).where(and(eq(seatRequests.studentId, studentId), eq(seatRequests.status, "pending")));
    }
  });
  return { ok: true };
}

export async function requestSeat(db: Db, studentId: string, seatId: string, today: string): Promise<Result> {
  if (!(await hasFeature(db, studentId, "housing"))) return { ok: false, message: "아직 집·자리 메뉴가 열리지 않았어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const [room] = await db.select({ startDate: classrooms.startDate }).from(classrooms).where(eq(classrooms.id, student.classId));
  if (!nextSeatChange(room.startDate, today)) return { ok: false, message: "자리 바꾸기 세 번이 모두 끝나서 이제 신청할 수 없어요." };
  const [seat] = await db.select().from(seats).where(and(eq(seats.id, seatId), eq(seats.classId, student.classId)));
  if (!seat || seat.kind === TEACHER_SEAT.kind) return { ok: false, message: "자리를 다시 골라 주세요." };
  if (seat.occupantId === studentId) return { ok: false, message: "이미 내 자리예요." };
  if ((await claimedSeatIds(db, student.classId)).has(seatId)) return { ok: false, message: "다른 친구가 선점비를 내고 앉은 자리예요." };
  const [reserved] = await db.select({ id: seatRequests.id }).from(seatRequests).where(and(eq(seatRequests.seatId, seatId), eq(seatRequests.status, "reserved"), ne(seatRequests.studentId, studentId)));
  if (reserved) return { ok: false, message: "다른 친구가 옮겨 오기로 한 자리예요." };
  const heldBy = (await heldSeats(db, student.classId)).get(seatId);
  if (heldBy && heldBy !== studentId) return { ok: false, message: "친구가 잠시 비워 둔 자리예요. 주급날에 그 친구가 돌아와요." };
  if (student.cash < ECONOMY.seatClaimFee && !(await seatFeeHolders(db, [studentId])).has(studentId)) return { ok: false, message: `자리 선점비 ${ECONOMY.seatClaimFee.toLocaleString("ko-KR")}꿈이 필요해요. 지금 현금은 ${student.cash.toLocaleString("ko-KR")}꿈이에요.` };
  await db.transaction(async (tx) => {
    await tx.update(seatRequests).set({ status: "cancelled", reviewedAt: new Date() }).where(and(eq(seatRequests.studentId, studentId), inArray(seatRequests.status, ["pending", "reserved"])));
    await tx.insert(seatRequests).values({ classId: student.classId, studentId, seatId });
  });
  return { ok: true };
}

export async function cancelSeatRequest(db: Db, studentId: string): Promise<Result> {
  await db.update(seatRequests).set({ status: "cancelled", reviewedAt: new Date() }).where(and(eq(seatRequests.studentId, studentId), inArray(seatRequests.status, ["pending", "reserved"])));
  return { ok: true };
}

export async function pendingSeatRequests(db: Db, classId: string, status: "pending" | "reserved" = "pending") {
  const rows = await db.select({ id: seatRequests.id, studentId: seatRequests.studentId, studentName: students.displayName, studentNumber: students.studentNumber, seatLabel: seats.label, seatKind: seats.kind, rent: sql<number>`${ECONOMY.weeklyRent}::int`, cash: students.cash, taken: seats.occupantId, createdAt: seatRequests.createdAt })
    .from(seatRequests).innerJoin(students, eq(students.id, seatRequests.studentId)).innerJoin(seats, eq(seats.id, seatRequests.seatId))
    .where(and(eq(seatRequests.classId, classId), eq(seatRequests.status, status))).orderBy(asc(seatRequests.createdAt));
  const prepaid = await seatFeeHolders(db, rows.map((r) => r.studentId));
  return rows.map((r) => ({ ...r, prepaid: prepaid.has(r.studentId) }));
}

/** 자리 신청 확인. 자리 이동은 자리 바꾸는 날에만 하므로, 승인하면 "예약"해 두고 그날 옮긴다 */
export async function reviewSeatRequest(db: Db, classId: string, requestId: string, approve: boolean): Promise<Result> {
  const [req] = await db.select().from(seatRequests).where(and(eq(seatRequests.id, requestId), eq(seatRequests.classId, classId)));
  if (!req || (req.status !== "pending" && !(req.status === "reserved" && !approve))) return { ok: false, message: "이미 처리한 신청이에요." };
  if (!approve) {
    await db.update(seatRequests).set({ status: "rejected", reviewedAt: new Date() }).where(eq(seatRequests.id, requestId));
    return { ok: true };
  }
  const [seat] = await db.select().from(seats).where(eq(seats.id, req.seatId));
  if (!seat) return { ok: false, message: "없어진 자리예요. 이 신청은 돌려보내 주세요." };
  // 친구가 앉은 자리도 된다(그 친구는 그날 무작위로 옮긴다). 선점비를 내고 앉은 친구는 스스로 옮겨 갈 때만
  if (seat.occupantId && seat.occupantId !== req.studentId && (await claimedSeatIds(db, classId)).has(seat.id)) {
    const [leaving] = await db.select({ id: seatRequests.id }).from(seatRequests).where(and(eq(seatRequests.studentId, seat.occupantId), eq(seatRequests.status, "reserved")));
    if (!leaving) return { ok: false, message: "다른 친구가 선점비를 내고 앉은 자리예요. 이 신청은 돌려보내 주세요." };
  }
  const [taken] = await db.select({ id: seatRequests.id }).from(seatRequests).where(and(eq(seatRequests.seatId, req.seatId), eq(seatRequests.status, "reserved")));
  if (taken) return { ok: false, message: "이미 다른 친구가 옮겨 오기로 한 자리예요." };
  const heldBy = (await heldSeats(db, classId)).get(req.seatId);
  if (heldBy && heldBy !== req.studentId) return { ok: false, message: "선생님 옆자리에 간 친구가 잠시 비워 둔 자리예요. 이 신청은 돌려보내 주세요." };
  const [who] = await db.select({ cash: students.cash }).from(students).where(eq(students.id, req.studentId));
  if ((who?.cash ?? 0) < ECONOMY.seatClaimFee && !(await seatFeeHolders(db, [req.studentId])).has(req.studentId)) return { ok: false, message: `이 학생은 지금 현금이 자리 선점비(${ECONOMY.seatClaimFee.toLocaleString("ko-KR")}꿈)보다 적어요. 돌려보내 주세요.` };
  await db.transaction(async (tx) => {
    await tx.update(seatRequests).set({ status: "reserved", reviewedAt: new Date() }).where(eq(seatRequests.id, requestId));
    // 같은 자리를 기다리던 다른 신청은 돌려보낸다
    await tx.update(seatRequests).set({ status: "rejected", reviewedAt: new Date() })
      .where(and(eq(seatRequests.seatId, req.seatId), eq(seatRequests.status, "pending")));
  });
  return { ok: true };
}

/** 자리 바꾸는 날: 예약된 자리 이동을 한꺼번에 하고 자리 선점비를 받는다. 선점비를 낼 현금이 없거나, 선점비를 내고 앉은 친구가 그대로 있으면 그 예약은 돌려보낸다. 그냥 앉아 있던 친구는 자리를 비우고, 이어지는 무작위 배치에서 새 자리에 앉는다 */
export async function applySeatMoves(db: Db, classId: string): Promise<{ moved: number; returned: number }> {
  const reserved = await db.select({ id: seatRequests.id, studentId: seatRequests.studentId, seatId: seatRequests.seatId, occupantId: seats.occupantId, cash: students.cash, label: seats.label })
    .from(seatRequests).innerJoin(seats, eq(seats.id, seatRequests.seatId)).innerJoin(students, eq(students.id, seatRequests.studentId))
    .where(and(eq(seatRequests.classId, classId), eq(seatRequests.status, "reserved"))).orderBy(asc(seatRequests.reviewedAt));
  // 선점한 친구가 앉은 자리는 그 친구도 이번에 옮겨 갈 때만 갈 수 있다(되지 않는 이동이 없어질 때까지 거른다)
  const held = await heldSeats(db, classId);
  const claimed = await claimedSeatIds(db, classId);
  const prepaid = await seatFeeHolders(db, reserved.map((r) => r.studentId));
  let valid = reserved.filter((r) => (r.cash >= ECONOMY.seatClaimFee || prepaid.has(r.studentId)) && (!held.has(r.seatId) || held.get(r.seatId) === r.studentId));
  for (;;) {
    const movers = new Set(valid.map((r) => r.studentId));
    const next = valid.filter((r) => !r.occupantId || r.occupantId === r.studentId || !claimed.has(r.seatId) || movers.has(r.occupantId));
    if (next.length === valid.length) break;
    valid = next;
  }
  const ok = new Set(valid.map((r) => r.id));
  const now = new Date();
  if (valid.length) {
    await db.update(seats).set({ occupantId: null }).where(and(eq(seats.classId, classId), inArray(seats.occupantId, valid.map((r) => r.studentId))));
    await db.update(seats).set({ occupantId: null }).where(inArray(seats.id, valid.map((r) => r.seatId)));
    for (const r of valid) {
      await db.update(seats).set({ occupantId: r.studentId }).where(eq(seats.id, r.seatId));
      await applyMoney(db, { studentId: r.studentId, kind: "seat_fee", cashDelta: prepaid.has(r.studentId) ? 0 : -ECONOMY.seatClaimFee, memo: `${r.label} 자리 선점비${prepaid.has(r.studentId) ? "(미리 낸 돈)" : ""}`, idempotencyKey: `seatfee:${r.id}` });
    }
    await db.update(seatRequests).set({ status: "approved", reviewedAt: now }).where(inArray(seatRequests.id, [...ok]));
  }
  const failed = reserved.filter((r) => !ok.has(r.id)).map((r) => r.id);
  if (failed.length) await db.update(seatRequests).set({ status: "rejected", reviewedAt: now }).where(inArray(seatRequests.id, failed));
  return { moved: valid.length, returned: failed.length };
}

/** 교사용: 지금까지 우리 반에 모인 세금(주거비)과 자리 선점비 */
export async function classTaxTotals(db: Db, classId: string): Promise<{ rent: number; seatFee: number }> {
  const rows = await db.select({ kind: transactions.kind, total: sql<number>`coalesce(sum(-${transactions.cashDelta} - ${transactions.savingsDelta}), 0)::int` })
    .from(transactions).innerJoin(students, eq(students.id, transactions.studentId))
    .where(and(eq(students.classId, classId), inArray(transactions.kind, ["rent", "seat_fee"]))).groupBy(transactions.kind);
  return { rent: rows.find((r) => r.kind === "rent")?.total ?? 0, seatFee: rows.find((r) => r.kind === "seat_fee")?.total ?? 0 };
}

/** 정산용: 학생별 주거비(세금). 자리가 있는 학생은 어느 자리든 같은 값. 자리를 하나도 만들지 않은 학급은 주거비 없이 운영한다 */
export async function rentByStudent(db: Db, classId: string): Promise<{ rents: Map<string, number>; usesSeats: boolean }> {
  const rows = await db.select({ occupantId: seats.occupantId, rent: seats.weeklyRent }).from(seats).where(eq(seats.classId, classId));
  return { rents: new Map(rows.filter((r) => r.occupantId).map((r) => [r.occupantId!, ECONOMY.weeklyRent])), usesSeats: rows.length > 0 };
}

// ── 일자리 공고 ──────────────────────────────────────

/** 공고를 올린 날. 예전에 직접 만든 공고는 날짜 칸이 비어 있어 만든 때로 센다 */
const postedDay = (p: { postedOn: string | null; createdAt: Date }) => p.postedOn ?? schoolDate(p.createdAt);
/** 공고는 올린 날에만 살아 있다. 지나면 맡은 공고까지 학생 화면에서 사라진다(기록은 지우지 않는다) */
const isToday = (p: { postedOn: string | null; createdAt: Date }, today: string) => postedDay(p) === today;
/** 고른 학생에게만 보낸 공고면 그 학생에게만 보인다 */
const isFor = (p: { targets: string[] | null }, studentId: string) => !p.targets?.length || p.targets.includes(studentId);
const GONE = "공고는 올라온 날에만 할 수 있어요. 이 공고는 지나갔어요.";

const ACTIVE = ["working", "submitted"] as const;
const TAKEN = ["working", "submitted", "confirmed"] as const;

/** 공고를 맡은 때. 하루 하나 규칙이 화면의 날짜와 같은 날로 세도록, 연습 날짜로 볼 때는 그날 아침으로 적는다 */
const takenAt = (today: string) => { const now = new Date(); return schoolDate(now) === today ? now : new Date(`${today}T09:00:00+09:00`); };
const tookOn = (apps: { status: string; appliedAt: Date }[], today: string) => apps.some((a) => a.status !== "cancelled" && schoolDate(a.appliedAt) === today);

async function takenCounts(db: Db, postingIds: string[]) {
  if (!postingIds.length) return new Map<string, number>();
  const rows = await db.select({ postingId: postingApplications.postingId, n: count() }).from(postingApplications).innerJoin(students, eq(students.id, postingApplications.studentId))
    .where(and(eq(students.tester, false), inArray(postingApplications.postingId, postingIds), inArray(postingApplications.status, [...TAKEN]))).groupBy(postingApplications.postingId);
  return new Map(rows.map((r) => [r.postingId, r.n]));
}

/** 공고가 어떤 직업의 일인지: 직업별 업무에서 뽑은 공고는 그 직업, 직접 만든 공고는 고른 직업 세계 */
async function postingJobLabel(db: Db): Promise<(p: { taskKey: string | null; worldKey: string | null }) => string | null> {
  const title = new Map((await db.select({ code: jobs.code, title: jobs.title }).from(jobs)).map((j) => [j.code, j.title]));
  const jobOf = new Map(TASKS.map((t) => [t.key, title.get(t.jobCode)]));
  return (p) => (p.taskKey ? jobOf.get(p.taskKey) : undefined) ?? JOB_WORLDS.find((w) => w.key === p.worldKey)?.name ?? null;
}

/** 공고를 받을 학생을 고르는 칸에 쓰는 명단. open: 공고 메뉴가 열려 있는지 */
export async function postingAudience(db: Db, classId: string) {
  const rows = await db.select({ id: students.id, number: students.studentNumber, name: students.displayName, locked: featureUnlocks.teacherLocked })
    .from(students).leftJoin(featureUnlocks, and(eq(featureUnlocks.studentId, students.id), eq(featureUnlocks.featureKey, "job_board")))
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"))).orderBy(asc(students.studentNumber));
  return rows.map(({ locked, ...s }) => ({ ...s, open: locked === false }));
}

/** 고른 학생이 모두 우리 반인지 본다. 아무도 고르지 않았으면 모두에게(null) */
export async function checkTargets(db: Db, classId: string, ids: readonly string[]): Promise<Result<{ targets: string[] | null }>> {
  const wanted = [...new Set(ids)];
  if (!wanted.length) return { ok: true, targets: null };
  const known = new Set((await postingAudience(db, classId)).map((s) => s.id));
  return wanted.every((id) => known.has(id)) ? { ok: true, targets: wanted } : { ok: false, message: "받을 학생을 다시 골라 주세요." };
}

export async function createPosting(db: Db, teacher: { id: string; classId: string }, input: PostingInput & { icon?: string }, today: string, targetIds: readonly string[] = []): Promise<Result> {
  const check = checkPosting(input);
  if (!check.ok) return check;
  const audience = await checkTargets(db, teacher.classId, targetIds);
  if (!audience.ok) return audience;
  await db.insert(postings).values({
    classId: teacher.classId, title: input.title.trim(), description: input.description.trim(), icon: (input.icon || "🧭").slice(0, 4),
    reward: input.reward, capacity: input.capacity, worldKey: input.worldKey, competencies: input.competencies, createdBy: teacher.id, postedOn: today, targets: audience.targets,
  });
  return { ok: true };
}

export async function setPostingStatus(db: Db, classId: string, postingId: string, status: "open" | "closed", today: string): Promise<Result> {
  const [p] = await db.select({ postedOn: postings.postedOn, createdAt: postings.createdAt }).from(postings).where(and(eq(postings.id, postingId), eq(postings.classId, classId)));
  if (p && status === "open" && !isToday(p, today)) return { ok: false, message: "지난 공고는 다시 열 수 없어요. 새 공고로 올려 주세요." };
  const updated = await db.update(postings).set({ status }).where(and(eq(postings.id, postingId), eq(postings.classId, classId))).returning({ id: postings.id });
  return updated.length ? { ok: true } : { ok: false, message: "우리 반 공고가 아니에요." };
}

/** 교사용 공고 목록(지원 현황 포함) */
export async function classPostings(db: Db, classId: string, today: string) {
  const list = await db.select().from(postings).where(eq(postings.classId, classId)).orderBy(desc(postings.createdAt));
  const apps = list.length ? await db.select({ postingId: postingApplications.postingId, status: postingApplications.status, name: students.displayName, number: students.studentNumber, tester: students.tester })
    .from(postingApplications).innerJoin(students, eq(students.id, postingApplications.studentId))
    .where(inArray(postingApplications.postingId, list.map((p) => p.id))).orderBy(asc(students.studentNumber)) : [];
  const jobLabel = await postingJobLabel(db);
  const names = new Map((await db.select({ id: students.id, name: students.displayName }).from(students).where(eq(students.classId, classId))).map((s) => [s.id, s.name]));
  return list.map((p) => {
    const mine = apps.filter((a) => a.postingId === p.id && a.status !== "cancelled");
    return { ...p, today: isToday(p, today), day: postedDay(p), job: jobLabel(p), targetNames: (p.targets ?? []).flatMap((id) => names.get(id) ?? []), applicants: mine, left: slotsLeft(p.capacity, mine.filter((a) => !a.tester).length) };
  });
}

/** 학생용 공고 게시판: 오늘 열린 공고 + 오늘 공고 중 내가 맡은 것. 다른 지원자 이름은 싣지 않는다 */
export async function jobBoard(db: Db, studentId: string, classId: string, today: string) {
  const list = (await db.select().from(postings).where(eq(postings.classId, classId)).orderBy(desc(postings.createdAt))).filter((p) => isToday(p, today) && isFor(p, studentId));
  const taken = await takenCounts(db, list.map((p) => p.id));
  const mine = (await db.select({ app: postingApplications, photoId: workPhotos.id }).from(postingApplications).leftJoin(workPhotos, eq(workPhotos.applicationId, postingApplications.id))
    .where(eq(postingApplications.studentId, studentId)).orderBy(desc(postingApplications.appliedAt))).map((r) => ({ ...r.app, photoId: r.photoId }));
  const byPosting = new Map(mine.map((a) => [a.postingId, a]));
  const jobLabel = await postingJobLabel(db);
  const items = list.map((p) => ({
    id: p.id, title: p.title, description: p.description, icon: p.icon, reward: p.reward, capacity: p.capacity, worldKey: p.worldKey, competencies: p.competencies, forMe: Boolean(p.targets?.length), job: jobLabel(p),
    open: p.status === "open", left: slotsLeft(p.capacity, taken.get(p.id) ?? 0), application: byPosting.get(p.id) ?? null,
  }));
  return {
    open: items.filter((p) => p.open && (!p.application || p.application.status === "cancelled")),
    mine: items.filter((p) => p.application && p.application.status !== "cancelled"),
    activeCount: items.flatMap((p) => p.application ?? []).filter((a) => (ACTIVE as readonly string[]).includes(a.status)).length,
    tookToday: tookOn(mine, today),
  };
}

export async function applyPosting(db: Db, studentId: string, postingId: string, today: string): Promise<Result> {
  if (!(await hasFeature(db, studentId, "job_board"))) return { ok: false, message: "아직 일자리 공고가 열리지 않았어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const [posting] = await db.select().from(postings).where(and(eq(postings.id, postingId), eq(postings.classId, student.classId)));
  if (!posting || !isFor(posting, studentId)) return { ok: false, message: "공고를 다시 골라 주세요." };
  if (!isToday(posting, today)) return { ok: false, message: GONE };
  const voyage = await classVoyage(db, student.classId, today);
  return db.transaction(async (tx) => {
    // 두 공고를 동시에 눌러도 하루 하나를 넘지 않도록 학생 줄을 잠근다
    await tx.select({ id: students.id }).from(students).where(eq(students.id, studentId)).for("no key update");
    // 같은 공고에 동시에 지원해도 인원을 넘지 않도록 공고 줄을 잠근다
    await tx.select({ id: postings.id }).from(postings).where(eq(postings.id, postingId)).for("update");
    const [existing] = await tx.select().from(postingApplications).where(and(eq(postingApplications.postingId, postingId), eq(postingApplications.studentId, studentId)));
    const [{ n: taken }] = await tx.select({ n: count() }).from(postingApplications).innerJoin(students, eq(students.id, postingApplications.studentId)).where(and(eq(students.tester, false), eq(postingApplications.postingId, postingId), inArray(postingApplications.status, [...TAKEN])));
    const own = await tx.select({ status: postingApplications.status, appliedAt: postingApplications.appliedAt, postedOn: postings.postedOn, createdAt: postings.createdAt }).from(postingApplications).innerJoin(postings, eq(postings.id, postingApplications.postingId)).where(eq(postingApplications.studentId, studentId));
    const active = own.filter((a) => isToday(a, today) && (ACTIVE as readonly string[]).includes(a.status)).length;
    const check = checkApply({ postingOpen: posting.status === "open", slotsLeft: student.tester ? 1 : slotsLeft(posting.capacity, taken), alreadyApplied: Boolean(existing && existing.status !== "cancelled"), activeCount: active, tookToday: !student.tester && tookOn(own, today), phase: voyage.phase, weekend: voyage.weekend });
    if (!check.ok) return check;
    if (existing) {
      await tx.delete(workPhotos).where(eq(workPhotos.applicationId, existing.id));
      await tx.update(postingApplications).set({ status: "working", summary: null, evidenceUrl: null, feedback: null, day: voyage.day, week: voyage.week, appliedAt: takenAt(today), submittedAt: null, reviewedAt: null }).where(eq(postingApplications.id, existing.id));
    } else {
      await tx.insert(postingApplications).values({ postingId, studentId, day: voyage.day, week: voyage.week, appliedAt: takenAt(today) });
    }
    return { ok: true } as const;
  });
}

export async function cancelApplication(db: Db, studentId: string, applicationId: string): Promise<Result> {
  const updated = await db.update(postingApplications).set({ status: "cancelled" })
    .where(and(eq(postingApplications.id, applicationId), eq(postingApplications.studentId, studentId), eq(postingApplications.status, "working"))).returning({ id: postingApplications.id });
  return updated.length ? { ok: true } : { ok: false, message: "수행 중인 공고만 그만둘 수 있어요." };
}

export async function submitApplication(db: Db, studentId: string, applicationId: string, input: { summary: string; photo?: Uint8Array | null }, today: string): Promise<Result> {
  if (!(await hasFeature(db, studentId, "job_board"))) return { ok: false, message: "지금은 일자리 공고가 잠겨 있어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const voyage = await classVoyage(db, student.classId, today);
  if (voyage.phase !== "sailing") return { ok: false, message: "항해 기간에만 제출할 수 있어요." };
  if (voyage.weekend) return { ok: false, message: "주말은 정박일이에요. 학교에 오는 날 제출해요." };
  const [posting] = await db.select({ postedOn: postings.postedOn, createdAt: postings.createdAt }).from(postingApplications).innerJoin(postings, eq(postings.id, postingApplications.postingId))
    .where(and(eq(postingApplications.id, applicationId), eq(postingApplications.studentId, studentId)));
  if (posting && !isToday(posting, today)) return { ok: false, message: GONE };
  const summary = input.summary.trim();
  if (summary.length < 5 || summary.length > 300) return { ok: false, message: "한 일을 5~300글자로 적어 주세요." };
  const photo = input.photo ?? null;
  const photoCheck = photo ? checkPhoto(photo) : null;
  if (photoCheck && !photoCheck.ok) return photoCheck;
  return db.transaction(async (raw): Promise<Result> => {
    const tx = raw as unknown as Db;
    const updated = await tx.update(postingApplications).set({ status: "submitted", summary, submittedAt: new Date(), day: voyage.day, week: voyage.week })
      .where(and(eq(postingApplications.id, applicationId), eq(postingApplications.studentId, studentId), eq(postingApplications.status, "working"))).returning({ id: postingApplications.id });
    if (!updated.length) return { ok: false, message: "수행 중인 공고가 아니에요." };
    // 돌려받아 다시 낼 때 새 사진을 고르지 않으면 먼저 낸 사진을 그대로 둔다
    if (photo) await savePhoto(tx, studentId, { applicationId }, photo);
    return { ok: true };
  });
}

export async function pendingApplications(db: Db, classId: string) {
  const jobLabel = await postingJobLabel(db);
  const rows = await db.select({ id: postingApplications.id, taskKey: postings.taskKey, worldKey: postings.worldKey, studentName: students.displayName, studentNumber: students.studentNumber, title: postings.title, icon: postings.icon, reward: postings.reward, summary: postingApplications.summary, evidenceUrl: postingApplications.evidenceUrl, photoId: workPhotos.id, day: postingApplications.day })
    .from(postingApplications).leftJoin(workPhotos, eq(workPhotos.applicationId, postingApplications.id)).innerJoin(postings, eq(postings.id, postingApplications.postingId)).innerJoin(students, eq(students.id, postingApplications.studentId))
    .where(and(eq(postings.classId, classId), eq(postingApplications.status, "submitted"))).orderBy(asc(postingApplications.submittedAt));
  return rows.map((r) => ({ ...r, job: jobLabel(r) }));
}

/** 공고 업무 확인: 보수 지급, 공고 경험 +1, 역량. 돌려보내면 다시 수행 중으로 */
export async function reviewApplication(db: Db, teacher: { id: string; classId: string }, applicationId: string, decision: "confirm" | "return", feedback: string, today: string): Promise<Result> {
  const [app] = await db.select({ id: postingApplications.id, studentId: postingApplications.studentId, status: postingApplications.status, classId: postings.classId, title: postings.title, reward: postings.reward, competencies: postings.competencies })
    .from(postingApplications).innerJoin(postings, eq(postings.id, postingApplications.postingId)).where(eq(postingApplications.id, applicationId));
  if (!app || app.classId !== teacher.classId) return { ok: false, message: "우리 반 공고가 아니에요." };
  if (app.status !== "submitted") return { ok: false, message: "이미 처리한 제출이에요." };
  if (decision === "return" && feedback.trim().length < 2) return { ok: false, message: "돌려보내는 까닭을 짧게 적어 주세요." };
  await db.transaction(async (tx) => {
    const updated = await tx.update(postingApplications).set({ status: decision === "confirm" ? "confirmed" : "working", feedback: feedback.trim() || null, reviewedAt: new Date() })
      .where(and(eq(postingApplications.id, applicationId), eq(postingApplications.status, "submitted"))).returning({ id: postingApplications.id });
    if (!updated.length || decision !== "confirm") return;
    await tx.update(studentProgress).set({ postingsCompleted: sql`${studentProgress.postingsCompleted} + 1`, updatedAt: new Date() }).where(eq(studentProgress.studentId, app.studentId));
    const events = Object.entries(app.competencies ?? {}).map(([competencyKey, points]) => ({ studentId: app.studentId, competencyKey, points, source: `posting:${applicationId}` }));
    if (events.length) await tx.insert(competencyEvents).values(events);
    await applyMoney(tx as unknown as Db, { studentId: app.studentId, kind: "job_reward", cashDelta: app.reward, memo: `공고 보수 · ${app.title}`, idempotencyKey: `posting:${applicationId}` });
  });
  const voyage = await classVoyage(db, teacher.classId, today);
  await syncUnlocks(db, app.studentId, voyage.day);
  return { ok: true };
}

// ── 은행원 창구 ──────────────────────────────────────

/**
 * 은행원 학생만 보는 우리 반 은행 장부. 선생님이 정한 대로 학생별 저축 금액까지 싣는다(2026-12-30). 현금과 학생 id는 싣지 않는다.
 */
export async function bankDesk(db: Db, classId: string, today: string) {
  const list = await db.select({ number: students.studentNumber, name: students.displayName, savings: students.savings }).from(students).where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false))).orderBy(asc(students.studentNumber));
  const since = new Date(`${today}T00:00:00+09:00`);
  const todayRows = await db.select({ kind: transactions.kind, n: count(), total: sql<number>`coalesce(sum(abs(${transactions.savingsDelta})), 0)::int` })
    .from(transactions).innerJoin(students, eq(students.id, transactions.studentId))
    .where(and(eq(students.classId, classId), eq(students.tester, false), inArray(transactions.kind, ["saving", "withdrawal"]), gte(transactions.createdAt, since)))
    .groupBy(transactions.kind);
  // 어제까지의 합계 = 지금 합계 - 오늘 늘고 준 만큼
  const [moved] = await db.select({ net: sql<number>`coalesce(sum(${transactions.savingsDelta}), 0)::int` }).from(transactions).innerJoin(students, eq(students.id, transactions.studentId))
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false), gte(transactions.createdAt, since)));
  // 다음 정산: 아직 하지 않은 주 가운데 가장 가까운 것. 1주차(인턴)는 정산하지 않는다
  const [[room], settled] = await Promise.all([
    db.select({ startDate: classrooms.startDate }).from(classrooms).where(eq(classrooms.id, classId)),
    db.select({ week: weeklySettlements.week }).from(weeklySettlements).where(eq(weeklySettlements.classId, classId)),
  ]);
  const done = new Set(settled.map((r) => r.week));
  let nextSettle: { week: number; date: string } | null = null;
  for (let week = ECONOMY.salaryStartsWeek; room?.startDate && !nextSettle && week <= PROGRAM_WEEKS; week += 1) if (!done.has(week)) nextSettle = { week, date: weekDates(room.startDate, week).payday };
  const pick = (kind: string) => todayRows.find((r) => r.kind === kind) ?? { n: 0, total: 0 };
  return {
    students: list.length,
    accounts: list.map((s) => ({ ...s, interest: weeklyInterest(s.savings) })),
    savers: list.filter((s) => s.savings > 0).length,
    totalSavings: list.reduce((sum, s) => sum + s.savings, 0),
    changeFromYesterday: moved.net,
    expectedInterest: list.reduce((sum, s) => sum + weeklyInterest(s.savings), 0),
    interestRate: ECONOMY.weeklyInterestRate,
    nextSettle,
    todaySaving: pick("saving"),
    todayWithdrawal: pick("withdrawal"),
  };
}
