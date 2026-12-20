// 첫 학급 만들기. 학급이 하나도 없을 때, 로그인으로 보호되는 미리보기에서만 열린다.
import { sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms } from "../db/schema.ts";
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
