// 연습 반 만들기(내 컴퓨터의 로컬 DB에만). 1주차를 마친 상태로 만들어 2주차부터 해 볼 수 있다.
// 개발 서버를 끈 다음 실행한다:  node scripts/practice-class.ts
// 연습 계정(로컬 전용): 학급코드 602 · 교사 "담임" PIN 1357 · 학생 "테스트" 7152 (친구 4명도 같은 PIN)
import path from "node:path";
import { eq, inArray } from "drizzle-orm";
import { openPglite, PROJECT_ROOT, type Db } from "../lib/server/db/client.ts";
import { classrooms, students } from "../lib/server/db/schema.ts";
import { addDays, isSchoolDay } from "../lib/odyssey/calendar.ts";
import { POSTING_TEMPLATES } from "../lib/odyssey/config.ts";
import { CLASSROOM_PRESET } from "../lib/odyssey/seat-layout.ts";
import { createClassWithTeacher, insertStudent, pendingSubmissions, reviewSubmission, settle } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding, saveMoney, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import { checkIn } from "../lib/server/services/attendance.ts";
import { createPosting, randomSeating, replaceSeatsWithLayout } from "../lib/server/services/life.ts";

const START = "2026-12-21";
const must = <T extends { ok: boolean; message?: string }>(r: T, what: string) => { if (!r.ok) throw new Error(`${what}: ${r.message}`); return r; };

const db = await openPglite(path.join(PROJECT_ROOT, ".data", "pglite"));
const [old] = await db.select({ id: classrooms.id }).from(classrooms).where(eq(classrooms.classCode, "602"));
if (old) { console.log("연습 반(602)이 이미 있어요. 그대로 두었어요."); process.exit(0); }

const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "602", className: "연습 반", teacherName: "담임", pin: "1357", startDate: START });
const teacher = { id: teacherId, classId, startDate: START };
const ids: string[] = [];
for (const [i, [name, job]] of ([["테스트", "hr"], ["하나", "reporter"], ["두리", "banker"], ["세나", "police"], ["네오", "designer"]] as const).entries()) {
  const id = await db.transaction((tx) => insertStudent(tx as unknown as Db, classId, name, i + 1, "7152"));
  must(await chooseJob(db, id, job), "직업"); await finishOnboarding(db, id);
  ids.push(id);
}
await db.update(students).set({ firstLogin: false }).where(inArray(students.id, ids));
must(await replaceSeatsWithLayout(db, classId, CLASSROOM_PRESET), "자리"); must(await randomSeating(db, classId), "자리 배정");

const jobs = await db.select({ id: students.id, job: students.jobCode }).from(students).where(inArray(students.id, ids));
let last = START;
for (let n = 1; n <= 5; n += 1) {
  const date = addDays(START, n - 1);
  if (!isSchoolDay(date)) continue;
  last = date;
  for (const s of jobs) {
    must(await checkIn(db, s.id, new Date(`${date}T09:00:00+09:00`)), "출석");
    const tasks = await tasksForJob(db, s.job);
    if (n <= 3) must(await submitTask(db, s.id, { taskKey: tasks[(n - 1) % tasks.length].key, summary: "연습으로 업무를 했어요" }, date), "업무");
  }
  for (const p of await pendingSubmissions(db, classId)) must(await reviewSubmission(db, teacher, p.id, "confirm", "", date), "확인");
}
for (const id of ids) must(await saveMoney(db, id, 100, last), "저축");
must(await settle(db, teacher, 1, last), "1주차 정산");
for (const t of POSTING_TEMPLATES.slice(0, 4)) must(await createPosting(db, teacher, { ...t, competencies: { ...t.competencies } }, last), "공고");
console.log(`연습 반(602)을 만들었어요. 1주차 마지막 등교일: ${last}`);
process.exit(0);
