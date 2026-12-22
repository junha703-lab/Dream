// 첫 학급 만들기. 학급이 하나도 없을 때, 로그인으로 보호되는 미리보기에서만 열린다.
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, credentials, teachers } from "../db/schema.ts";
import { hashPin } from "../pin.ts";
import { endAllSessions } from "./auth.ts";
import { createClassWithTeacher } from "./teacher.ts";

type Env = Record<string, string | undefined>;
type SetupInput = { classCode: string; className: string; teacherName: string; pin: string; confirm: string };

/** 실제 사이트는 누구나 들어올 수 있으므로 열지 않는다. 환경을 알 수 없는 운영 빌드도 닫아 둔다. */
function allowedPlace(env: Env): boolean {
  return env.VERCEL_ENV ? env.VERCEL_ENV === "preview" : env.NODE_ENV !== "production";
}

export async function firstSetupOpen(db: Db, env: Env = process.env): Promise<boolean> {
  if (!allowedPlace(env)) return false;
  return (await db.select({ id: classrooms.id }).from(classrooms).limit(1)).length === 0;
}

export async function createFirstClass(db: Db, input: SetupInput, env: Env = process.env): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!allowedPlace(env)) return { ok: false, message: "여기서는 학급을 만들 수 없어요." };
  const classCode = input.classCode.trim(), className = input.className.trim(), teacherName = input.teacherName.trim();
  if (!classCode || classCode.length > 20 || className.length < 2 || className.length > 30 || !teacherName || teacherName.length > 20) return { ok: false, message: "학급코드, 학급 이름, 선생님 이름을 확인해 주세요." };
  if (!/^\d{4,8}$/.test(input.pin)) return { ok: false, message: "PIN은 숫자 4~8자리로 정해 주세요." };
  if (input.pin !== input.confirm) return { ok: false, message: "두 PIN이 서로 달라요." };
  return db.transaction(async (tx) => {
    // 두 번 눌러도 학급은 하나만 생기게 한 줄로 세운다
    await tx.execute(sql`select pg_advisory_xact_lock(40603)`);
    if (!(await firstSetupOpen(tx as unknown as Db, env))) return { ok: false as const, message: "이미 학급이 있어요. 로그인 화면으로 가 주세요." };
    await createClassWithTeacher(tx as unknown as Db, { classCode, className, teacherName, pin: input.pin });
    return { ok: true as const };
  });
}

// ── 선생님 PIN 다시 정하기 ─────────────────────────
// 예전 PIN을 잊었을 때 쓴다. 본인 확인은 미리보기 주소의 Vercel 로그인이 맡으므로 실제 사이트에서는 절대 열지 않는다.

export function teacherPinResetOpen(env: Env = process.env): boolean {
  return allowedPlace(env);
}

/** 고를 수 있는 선생님 계정(로그인할 때 쓰는 이름과 학급코드까지만) */
export async function teacherAccounts(db: Db, env: Env = process.env) {
  if (!allowedPlace(env)) return [];
  return db.select({ id: teachers.id, name: teachers.displayName, classCode: classrooms.classCode, className: classrooms.name })
    .from(teachers).innerJoin(classrooms, eq(classrooms.id, teachers.classId)).orderBy(classrooms.classCode, teachers.displayName);
}

export async function resetTeacherPin(db: Db, input: { teacherId: string; pin: string; confirm: string }, env: Env = process.env): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!allowedPlace(env)) return { ok: false, message: "여기서는 PIN을 바꿀 수 없어요." };
  if (!/^[0-9]{4,8}$/.test(input.pin)) return { ok: false, message: "PIN은 숫자 4~8자리로 정해 주세요." };
  if (input.pin !== input.confirm) return { ok: false, message: "두 PIN이 서로 달라요." };
  if (/^(\d)\1+$/.test(input.pin) || "0123456789".includes(input.pin) || "9876543210".includes(input.pin)) return { ok: false, message: "너무 쉬운 PIN이에요. 다른 숫자로 만들어 주세요." };
  const account = (await teacherAccounts(db, env)).find((t) => t.id === input.teacherId);
  if (!account) return { ok: false, message: "선생님 계정을 골라 주세요." };
  const pinHash = await hashPin(input.pin);
  return db.transaction(async (tx) => {
    const changed = await tx.update(credentials).set({ pinHash, temporary: false, failedAttempts: 0, lockedUntil: null, updatedAt: new Date() })
      .where(and(eq(credentials.userId, account.id), eq(credentials.role, "teacher"))).returning({ userId: credentials.userId });
    if (!changed.length) return { ok: false as const, message: "선생님 계정을 찾지 못했어요." };
    // 예전 PIN으로 들어와 있던 기기는 모두 로그아웃
    await endAllSessions(tx as unknown as Db, account.id);
    return { ok: true as const };
  });
}
