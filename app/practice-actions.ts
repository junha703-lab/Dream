"use server";
// 연습용 날짜 넘기기. 개발 서버(내 컴퓨터)에서만 동작하고, 배포된 사이트에서는 아무 일도 하지 않는다.
import { eq } from "drizzle-orm";
import { heroLevel, heroXp } from "@/lib/odyssey/hero.ts";
import { studentProgress } from "@/lib/server/db/schema.ts";
import { studentGate } from "@/lib/server/session.ts";
import { revalidatePath } from "next/cache";
import { PRACTICE, setPracticeDate } from "@/lib/server/practice-clock.ts";

export async function practiceDateAction(form: FormData): Promise<void> {
  if (!PRACTICE) return;
  setPracticeDate(String(form.get("date") ?? "") || null);
  revalidatePath("/", "layout");
}

/** 연습 서버에서만: 로그인한 학생의 레벨업 축하를 한 번 더 보여 준다(바로 앞 레벨까지만 본 것으로 되돌림) */
export async function replayLevelUpAction(): Promise<void> {
  if (!PRACTICE) return;
  const { db, student, progress } = await studentGate();
  const level = heroLevel(heroXp(progress)).level;
  await db.update(studentProgress).set({ levelSeen: Math.max(1, level - 1) }).where(eq(studentProgress.studentId, student.id));
  revalidatePath("/s", "layout");
}
