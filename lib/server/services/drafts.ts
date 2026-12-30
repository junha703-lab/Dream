// 오늘의 공고: 직업마다 업무 하나씩을 무작위로 뽑아 초안으로 보여 주고, 선생님이 확인해 보낸 것만 공고가 된다.
// 초안은 저장하지 않는다. 학생에게는 보내기 전까지 아무것도 보이지 않는다.
import { createHash } from "node:crypto";
import { and, count, eq, isNotNull, lt, max } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, featureUnlocks, jobs, postings, students } from "../db/schema.ts";
import { checkPosting, roomFor } from "../../odyssey/life.ts";
import { drawPostings, postingPool } from "../../odyssey/tasks.ts";
import { isSchoolDay, weekday } from "../../odyssey/calendar.ts";
import { checkTargets } from "./life.ts";
import { classVoyage } from "./progress.ts";
import type { Result } from "./student.ts";

/** 같은 날 같은 번째 뽑기는 늘 같은 결과가 나오게 하는 난수 */
function seeded(seed: string): () => number {
  let n = 0;
  return () => createHash("sha256").update(`${seed}:${n++}`).digest().readUInt32BE(0) / 2 ** 32;
}

async function openPool(db: Db, today: string) {
  const list = await db.select().from(jobs).where(eq(jobs.active, true));
  const byCode = new Map(list.map((j) => [j.code, j]));
  return postingPool(weekday(today)).flatMap((task) => { const job = byCode.get(task.jobCode); return job ? [{ task, job }] : []; });
}

/** 오늘 보낼 공고 초안. draw를 바꾸면 다시 뽑는다 */
export async function postingDrafts(db: Db, classId: string, today: string, draw = 0) {
  const voyage = await classVoyage(db, classId, today);
  const [pool, history, [readers]] = await Promise.all([
    openPool(db, today),
    db.select({ taskKey: postings.taskKey, last: max(postings.postedOn) }).from(postings).where(and(eq(postings.classId, classId), isNotNull(postings.taskKey))).groupBy(postings.taskKey),
    db.select({ n: count() }).from(featureUnlocks).innerJoin(students, eq(students.id, featureUnlocks.studentId))
      .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false), eq(featureUnlocks.featureKey, "job_board"), eq(featureUnlocks.teacherLocked, false))),
  ]);
  const last = new Map(history.map((h) => [h.taskKey!, h.last]));
  const picked = new Set(drawPostings(pool.map((p) => p.task), last, seeded(`${classId}:${today}:${draw}`)).map((t) => t.key));
  return {
    schoolDay: voyage.phase === "sailing" && isSchoolDay(today),
    /** 공고 메뉴가 열린 학생 수 */
    readers: readers.n,
    sentToday: history.filter((h) => h.last === today).length,
    drafts: pool.filter((p) => picked.has(p.task.key)).map(({ task, job }) => ({ key: task.key, icon: task.icon, title: task.title, description: task.description, capacity: task.pair ? 2 : 1, jobTitle: job.title, jobIcon: job.icon })),
  };
}

/** 선생님이 고른 초안을 공고로 보낸다. 공고는 보낸 날에만 살아 있다(life.ts isToday) */
export async function sendPostings(db: Db, teacher: { id: string; classId: string }, keys: string[], reward: number, today: string, targetIds: readonly string[] = []): Promise<Result<{ sent: number }>> {
  const voyage = await classVoyage(db, teacher.classId, today);
  if (voyage.phase !== "sailing" || !isSchoolDay(today)) return { ok: false, message: "공고는 항해 기간의 학교 오는 날에 보내요." };
  const wanted = new Set(keys);
  if (!wanted.size) return { ok: false, message: "보낼 공고를 하나 이상 골라 주세요." };
  const chosen = (await openPool(db, today)).filter((p) => wanted.has(p.task.key));
  if (chosen.length !== wanted.size) return { ok: false, message: "보낼 수 없는 공고가 있어요. 다시 뽑아 주세요." };
  const audience = await checkTargets(db, teacher.classId, targetIds);
  if (!audience.ok) return audience;
  const values = chosen.map(({ task, job }) => ({
    classId: teacher.classId, title: task.title, description: task.description, icon: task.icon, reward, capacity: roomFor(task.pair ? 2 : 1, targetIds), worldKey: job.worldKey,
    competencies: Object.fromEntries(Object.keys(job.competencies).map((k) => [k, 1])), createdBy: teacher.id, taskKey: task.key, postedOn: today, targets: audience.targets,
  }));
  for (const v of values) { const check = checkPosting(v); if (!check.ok) return check; }
  return db.transaction(async (tx) => {
    // 두 번 눌러도 같은 공고가 두 개 생기지 않게 학급 줄을 잠그고 오늘 보낸 것을 뺀다
    await tx.select({ id: classrooms.id }).from(classrooms).where(eq(classrooms.id, teacher.classId)).for("update");
    const already = new Set((await tx.select({ key: postings.taskKey }).from(postings).where(and(eq(postings.classId, teacher.classId), eq(postings.postedOn, today)))).map((r) => r.key));
    const fresh = values.filter((v) => !already.has(v.taskKey));
    if (!fresh.length) return { ok: false as const, message: "이미 오늘 보낸 공고예요." };
    await tx.update(postings).set({ status: "closed" }).where(and(eq(postings.classId, teacher.classId), eq(postings.status, "open"), isNotNull(postings.taskKey), lt(postings.postedOn, today)));
    await tx.insert(postings).values(fresh);
    return { ok: true as const, sent: fresh.length };
  });
}
