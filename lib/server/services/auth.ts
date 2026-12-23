// 로그인·세션·PIN 변경. 쿠키는 다루지 않는다(app/의 서버 액션이 맡음).
import { and, eq, lt, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, credentials, sessions, students, teachers } from "../db/schema.ts";
import { hashPin, hashToken, isFourDigitPin, newSessionToken, verifyPin } from "../pin.ts";

export const SESSION_HOURS = 8;
/** 여러 번 틀리면 기다리게 하는 것은 선생님 계정뿐이다. 학생은 몇 번 틀려도 바로 다시 해 볼 수 있다(선생님 결정) */
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 10;

export type Role = "student" | "teacher";
export type LoginResult =
  | { ok: true; role: Role; userId: string; token: string; firstLogin: boolean }
  | { ok: false; code: "INVALID" | "LOCKED" | "DISABLED" | "FORMAT"; message: string };

const INVALID = { ok: false as const, code: "INVALID" as const, message: "학급코드, 이름 또는 PIN이 맞지 않아요." };

function normalizeName(name: string): string {
  return name.normalize("NFC").replace(/\s+/g, "").trim();
}

type Candidate = { id: string; status: string; firstLogin: boolean; pinHash: string; failed: number; lockedUntil: Date | null };

async function attempt(db: Db, role: Role, candidates: Candidate[], pin: string, now: Date): Promise<LoginResult> {
  let sawLock = false;
  for (const c of candidates) {
    if (role === "student") c.lockedUntil = null;
    // 대기 시간이 지났으면 실패 횟수를 처음부터 센다
    if (c.lockedUntil && c.lockedUntil <= now) {
      await db.update(credentials).set({ failedAttempts: 0, lockedUntil: null }).where(eq(credentials.userId, c.id));
      c.failed = 0; c.lockedUntil = null;
    }
    if (c.lockedUntil) { sawLock = true; continue; }
    if (await verifyPin(pin, c.pinHash)) {
      if (c.status !== "active") return { ok: false, code: "DISABLED", message: "계정을 사용할 수 없어요. 선생님께 문의해 주세요." };
      await db.update(credentials).set({ failedAttempts: 0, lockedUntil: null }).where(eq(credentials.userId, c.id));
      const token = await createSession(db, role, c.id, now);
      return { ok: true, role, userId: c.id, token, firstLogin: c.firstLogin };
    }
  }
  if (role === "student") return INVALID;
  for (const c of candidates) {
    if (c.lockedUntil) continue;
    const failed = c.failed + 1;
    const lockedUntil = failed >= MAX_FAILED ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null;
    if (lockedUntil) sawLock = true;
    await db.update(credentials).set({ failedAttempts: failed, lockedUntil, updatedAt: now }).where(eq(credentials.userId, c.id));
  }
  if (sawLock) return { ok: false, code: "LOCKED", message: `PIN을 여러 번 틀려서 ${LOCK_MINUTES}분 동안 기다려야 해요. 잘 모르겠다면 선생님께 말해 주세요.` };
  return INVALID;
}

export async function loginStudent(db: Db, input: { classCode: string; name: string; pin: string }, now = new Date()): Promise<LoginResult> {
  if (!isFourDigitPin(input.pin) || !input.classCode.trim() || !input.name.trim()) {
    return { ok: false, code: "FORMAT", message: "학급코드, 이름, 숫자 4자리 PIN을 모두 입력해 주세요." };
  }
  const rows = await db
    .select({ id: students.id, status: students.accountStatus, firstLogin: students.firstLogin, name: students.displayName, pinHash: credentials.pinHash, failed: credentials.failedAttempts, lockedUntil: credentials.lockedUntil })
    .from(students)
    .innerJoin(classrooms, eq(classrooms.id, students.classId))
    .innerJoin(credentials, eq(credentials.userId, students.id))
    .where(sql`lower(${classrooms.classCode}) = lower(${input.classCode.trim()})`);
  const wanted = normalizeName(input.name);
  const candidates = rows.filter((row) => normalizeName(row.name) === wanted);
  if (!candidates.length) return INVALID;
  return attempt(db, "student", candidates, input.pin, now);
}

export async function loginTeacher(db: Db, input: { classCode: string; name: string; pin: string }, now = new Date()): Promise<LoginResult> {
  if (!/^[0-9]{4,8}$/.test(input.pin) || !input.classCode.trim() || !input.name.trim()) {
    return { ok: false, code: "FORMAT", message: "학급코드, 이름, PIN을 모두 입력해 주세요." };
  }
  const rows = await db
    .select({ id: teachers.id, status: teachers.accountStatus, name: teachers.displayName, pinHash: credentials.pinHash, failed: credentials.failedAttempts, lockedUntil: credentials.lockedUntil })
    .from(teachers)
    .innerJoin(classrooms, eq(classrooms.id, teachers.classId))
    .innerJoin(credentials, eq(credentials.userId, teachers.id))
    .where(sql`lower(${classrooms.classCode}) = lower(${input.classCode.trim()})`);
  const wanted = normalizeName(input.name);
  const candidates = rows.filter((row) => normalizeName(row.name) === wanted).map((row) => ({ ...row, firstLogin: false }));
  if (!candidates.length) return INVALID;
  return attempt(db, "teacher", candidates, input.pin, now);
}

export async function createSession(db: Db, role: Role, userId: string, now = new Date()): Promise<string> {
  const token = newSessionToken();
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.insert(sessions).values({ tokenHash: hashToken(token), role, userId, expiresAt: new Date(now.getTime() + SESSION_HOURS * 3_600_000) });
  return token;
}

export async function sessionUser(db: Db, token: string | undefined, now = new Date()): Promise<{ role: Role; userId: string } | null> {
  if (!token) return null;
  const [row] = await db.select().from(sessions).where(eq(sessions.tokenHash, hashToken(token))).limit(1);
  if (!row || row.expiresAt <= now) return null;
  return { role: row.role as Role, userId: row.userId };
}

export async function endSession(db: Db, token: string | undefined): Promise<void> {
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function endAllSessions(db: Db, userId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function changeStudentPin(db: Db, studentId: string, pin: string, confirm: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isFourDigitPin(pin)) return { ok: false, message: "PIN은 숫자 4자리로 만들어 주세요." };
  if (pin !== confirm) return { ok: false, message: "두 PIN이 서로 달라요. 다시 입력해 주세요." };
  if (/^(\d)\1{3}$/.test(pin) || pin === "1234") return { ok: false, message: "너무 쉬운 PIN이에요. 다른 숫자로 만들어 주세요." };
  const [cred] = await db.select({ pinHash: credentials.pinHash, temporary: credentials.temporary }).from(credentials).where(eq(credentials.userId, studentId));
  if (cred?.temporary && await verifyPin(pin, cred.pinHash)) return { ok: false, message: "선생님이 준 첫 비밀번호와 다른 PIN으로 만들어 주세요." };
  const pinHash = await hashPin(pin);
  await db.transaction(async (tx) => {
    await tx.update(credentials).set({ pinHash, temporary: false, failedAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(and(eq(credentials.userId, studentId), eq(credentials.role, "student")));
    await tx.update(students).set({ firstLogin: false, updatedAt: new Date() }).where(eq(students.id, studentId));
  });
  return { ok: true };
}
