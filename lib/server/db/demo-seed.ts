// 개발용 데모 학급. PGlite(로컬)에서만 만든다. 운영 DB에는 절대 쓰지 않는다.
// 데모 계정(로컬 전용): 학급코드 603 · 교사 "담임" PIN 1357 · 학생 김민준 3841 / 박서윤 7152 / 이지우 2904
import { count } from "drizzle-orm";
import type { Db } from "./client.ts";
import { classrooms } from "./schema.ts";
import { addDays, schoolDate, weekday } from "../../odyssey/calendar.ts";
import { createClassWithTeacher, insertStudent } from "../services/teacher.ts";

export const DEMO = {
  classCode: "603", className: "6학년 3반", teacherName: "담임", teacherPin: "1357",
  students: [
    { name: "김민준", number: 1, pin: "3841" },
    { name: "박서윤", number: 2, pin: "7152" },
    { name: "이지우", number: 3, pin: "2904" },
  ],
};

/** 이번 주 월요일(한국 날짜) */
export function thisMonday(today = schoolDate()): string {
  const d = weekday(today);
  return addDays(today, d === 0 ? -6 : 1 - d);
}

export async function seedDemo(db: Db): Promise<void> {
  const [{ n }] = await db.select({ n: count() }).from(classrooms);
  if (n > 0) return;
  const { classId } = await createClassWithTeacher(db, { classCode: DEMO.classCode, className: DEMO.className, teacherName: DEMO.teacherName, pin: DEMO.teacherPin, startDate: thisMonday() });
  for (const s of DEMO.students) await db.transaction((tx) => insertStudent(tx as unknown as Db, classId, s.name, s.number, s.pin));
}
