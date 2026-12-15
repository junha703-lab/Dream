// 쿠키 세션과 페이지 보호. 서버 컴포넌트·서버 액션에서만 쓴다.
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, type Db } from "./db/client.ts";
import { sessionUser, SESSION_HOURS } from "./services/auth.ts";
import { getStudent, type StudentRow } from "./services/student.ts";
import { getTeacher, type TeacherRow } from "./services/teacher.ts";
import { classVoyage, openFeatures, progressSnapshot, syncUnlocks, unlockRows } from "./services/progress.ts";
import { schoolDate, type VoyageDay } from "../odyssey/calendar.ts";
import { requirementFor, type ProgressSnapshot } from "../odyssey/unlocks.ts";
import type { FeatureKey } from "../odyssey/config.ts";

export const SESSION_COOKIE = "fo_session";

/** 오늘(한국 날짜). 개발 중에는 ODYSSEY_TODAY로 날짜를 바꿔 시험할 수 있다. */
export function today(): string {
  const forced = process.env.NODE_ENV !== "production" ? process.env.ODYSSEY_TODAY : undefined;
  return forced && /^\d{4}-\d{2}-\d{2}$/.test(forced) ? forced : schoolDate();
}

export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_HOURS * 3600,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function currentUser(): Promise<{ db: Db; role: "student" | "teacher"; userId: string } | null> {
  const db = await getDb();
  const user = await sessionUser(db, await sessionToken());
  return user ? { db, ...user } : null;
}

export type StudentContext = { db: Db; student: StudentRow; voyage: VoyageDay; today: string };

/** 학생 페이지 입구. 단계에 맞지 않으면 알맞은 곳으로 보낸다. */
export async function requireStudent(stage: "pin" | "welcome" | "app" = "app"): Promise<StudentContext> {
  const user = await currentUser();
  if (!user || user.role !== "student") redirect("/");
  const student = await getStudent(user.db, user.userId);
  if (!student || student.status !== "active") redirect("/logout");
  if (stage !== "pin" && student.firstLogin) redirect("/pin");
  if (stage === "pin" && !student.firstLogin) redirect("/s");
  if (stage === "app" && !student.onboarded) redirect("/welcome");
  if (stage === "welcome" && student.onboarded) redirect("/s");
  const day = today();
  const voyage = await classVoyage(user.db, student.classId, day);
  return { db: user.db, student, voyage, today: day };
}

export type FeatureGate = StudentContext & { open: Set<FeatureKey>; progress: ProgressSnapshot };

/** 학생 화면(/s/…) 공통: 해금 규칙을 적용한 뒤 열린 기능을 돌려준다. */
export const studentGate = cache(async (): Promise<FeatureGate> => {
  const ctx = await requireStudent("app");
  await syncUnlocks(ctx.db, ctx.student.id, ctx.voyage.day);
  const open = openFeatures(await unlockRows(ctx.db, ctx.student.id));
  const progress = await progressSnapshot(ctx.db, ctx.student.id, ctx.voyage.day);
  return { ...ctx, open, progress };
});

/** 기능 페이지 입구. 잠겨 있으면 데이터 없이 잠금 안내만 돌려준다. */
export async function requireFeature(feature: FeatureKey) {
  const gate = await studentGate();
  if (gate.open.has(feature)) return { ...gate, locked: false as const };
  return { ...gate, locked: true as const, requirement: requirementFor(feature, gate.progress) };
}

export async function requireTeacher(): Promise<{ db: Db; teacher: TeacherRow; voyage: VoyageDay; today: string }> {
  const user = await currentUser();
  if (!user || user.role !== "teacher") redirect("/");
  const teacher = await getTeacher(user.db, user.userId);
  if (!teacher || teacher.status !== "active") redirect("/logout");
  const day = today();
  return { db: user.db, teacher, voyage: await classVoyage(user.db, teacher.classId, day), today: day };
}
