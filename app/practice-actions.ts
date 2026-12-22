"use server";
// 연습용 날짜 넘기기. 개발 서버(내 컴퓨터)에서만 동작하고, 배포된 사이트에서는 아무 일도 하지 않는다.
import { revalidatePath } from "next/cache";
import { PRACTICE, setPracticeDate } from "@/lib/server/practice-clock.ts";

export async function practiceDateAction(form: FormData): Promise<void> {
  if (!PRACTICE) return;
  setPracticeDate(String(form.get("date") ?? "") || null);
  revalidatePath("/", "layout");
}
