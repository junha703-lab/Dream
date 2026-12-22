// 3단계 성장: 배지 지급, 대표 배지, 역량이 쌓인 과정. 로그인한 학생 ID만 받고, 다른 학생과 비교하는 값은 만들지 않는다.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { basicJobTasks, competencyEvents, jobs, postingApplications, postings, studentBadges, studentProgress, students, taskSubmissions, transactions, weeklyReflections } from "../db/schema.ts";
import { dueBadges, isBadgeKey, type BadgeKey, type BadgeStats } from "../../odyssey/badges.ts";
import type { Result } from "./student.ts";

/** 확인받은 일이 속한 직업 세계. 기본업무와 공고를 따로 센다 */
export async function worldCounts(db: Db, studentId: string): Promise<{ tasks: Record<string, number>; postings: Record<string, number> }> {
  const [tasks, posted] = await Promise.all([db.select({ world: jobs.worldKey, n: sql<number>`count(*)::int` }).from(taskSubmissions)
    .innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey)).innerJoin(jobs, eq(jobs.code, basicJobTasks.jobCode))
    .where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.status, "confirmed"))).groupBy(jobs.worldKey),
  db.select({ world: postings.worldKey, n: sql<number>`count(*)::int` }).from(postingApplications)
    .innerJoin(postings, eq(postings.id, postingApplications.postingId))
    .where(and(eq(postingApplications.studentId, studentId), eq(postingApplications.status, "confirmed"))).groupBy(postings.worldKey)]);
  return {
    tasks: Object.fromEntries(tasks.map((r) => [r.world, r.n])),
    postings: Object.fromEntries(posted.flatMap((r) => (r.world ? [[r.world, r.n]] : []))),
  };
}

export async function badgeStats(db: Db, studentId: string): Promise<BadgeStats> {
  const [[row], [points], worlds] = await Promise.all([db.select({
    basicTasksConfirmed: studentProgress.basicTasksConfirmed, postingsCompleted: studentProgress.postingsCompleted, firstSavingDone: studentProgress.firstSavingDone,
    savingGoalReached: studentProgress.savingGoalReached, donations: studentProgress.donationCount, savings: students.savings,
    attendedDays: sql<number>`(select coalesce(sum(sign(t.cash_delta)), 0)::int from ${transactions} t where t.student_id = ${students.id} and t.kind = 'attendance')`,
    savingWeeks: sql<number>`(select count(distinct date_trunc('week', t.created_at at time zone 'Asia/Seoul'))::int from ${transactions} t where t.student_id = ${students.id} and t.kind = 'saving')`,
    interestTimes: sql<number>`(select count(*)::int from ${transactions} t where t.student_id = ${students.id} and t.kind = 'interest')`,
    rentTimes: sql<number>`(select count(*)::int from ${transactions} t where t.student_id = ${students.id} and t.kind = 'rent')`,
    friendReviews: sql<number>`(select count(*)::int from ${taskSubmissions} s where s.verifier_student_id = ${students.id} and s.reviewer_id = ${students.id} and s.status <> 'pending')`,
    reflectionWeeks: sql<number>`(select count(*)::int from ${weeklyReflections} w where w.student_id = ${students.id})`,
    retriedTasks: sql<number>`(select count(distinct s.task_key)::int from ${taskSubmissions} s join ${taskSubmissions} b on b.student_id = s.student_id and b.task_key = s.task_key and b.status = 'returned' and b.submitted_at < s.submitted_at where s.student_id = ${students.id} and s.status = 'confirmed')`,
    secondJobTasks: sql<number>`coalesce((select count(*)::int from ${taskSubmissions} s join ${basicJobTasks} k on k.key = s.task_key where s.student_id = ${students.id} and s.status = 'confirmed' group by k.job_code order by count(*) desc offset 1 limit 1), 0)`,
    grownCompetencies: sql<number>`(select count(*)::int from (select 1 from ${competencyEvents} e where e.student_id = ${students.id} group by e.competency_key having sum(e.points) >= 3) g)`,
  }).from(students).innerJoin(studentProgress, eq(studentProgress.studentId, students.id)).where(eq(students.id, studentId)),
  db.select({ total: sql<number>`coalesce(sum(${competencyEvents.points}), 0)::int` }).from(competencyEvents)
    .where(and(eq(competencyEvents.studentId, studentId), eq(competencyEvents.competencyKey, "collaborative_communication"))),
  worldCounts(db, studentId)]);
  return {
    basicTasksConfirmed: row?.basicTasksConfirmed ?? 0, postingsCompleted: row?.postingsCompleted ?? 0, firstSavingDone: row?.firstSavingDone ?? false, savingGoalReached: row?.savingGoalReached ?? false,
    donations: row?.donations ?? 0, savings: row?.savings ?? 0, communicationPoints: points?.total ?? 0,
    attendedDays: row?.attendedDays ?? 0, savingWeeks: row?.savingWeeks ?? 0, interestTimes: row?.interestTimes ?? 0, rentTimes: row?.rentTimes ?? 0,
    friendReviews: row?.friendReviews ?? 0, reflectionWeeks: row?.reflectionWeeks ?? 0, retriedTasks: row?.retriedTasks ?? 0, secondJobTasks: row?.secondJobTasks ?? 0, grownCompetencies: row?.grownCompetencies ?? 0,
    postingsByWorld: worlds.postings, worldsExperienced: new Set([...Object.keys(worlds.tasks), ...Object.keys(worlds.postings)]).size,
  };
}

/** 조건을 채운 배지를 지급한다. 여러 번 불러도 한 번만 받는다. 해금 규칙보다 먼저 부른다. */
export async function awardBadges(db: Db, studentId: string, day: number): Promise<BadgeKey[]> {
  const [have, stats] = await Promise.all([db.select({ key: studentBadges.badgeKey }).from(studentBadges).where(eq(studentBadges.studentId, studentId)), badgeStats(db, studentId)]);
  const due = dueBadges(stats, new Set(have.map((r) => r.key)));
  if (due.length) await db.insert(studentBadges).values(due.map((badgeKey) => ({ studentId, badgeKey, day }))).onConflictDoNothing();
  return due;
}

export async function myBadges(db: Db, studentId: string): Promise<{ key: BadgeKey; day: number }[]> {
  const rows = await db.select({ key: studentBadges.badgeKey, day: studentBadges.day }).from(studentBadges)
    .where(eq(studentBadges.studentId, studentId)).orderBy(asc(studentBadges.awardedAt), asc(studentBadges.badgeKey));
  return rows.flatMap((r) => (isBadgeKey(r.key) ? [{ key: r.key, day: r.day }] : []));
}

export async function unseenBadges(db: Db, studentId: string): Promise<BadgeKey[]> {
  const rows = await db.select({ key: studentBadges.badgeKey }).from(studentBadges)
    .where(and(eq(studentBadges.studentId, studentId), isNull(studentBadges.seenAt))).orderBy(asc(studentBadges.awardedAt), asc(studentBadges.badgeKey));
  return rows.map((r) => r.key).filter(isBadgeKey);
}

/** 화면에 보여 준 배지만 본 것으로 표시한다 */
export async function markBadgesSeen(db: Db, studentId: string, keys: string[]): Promise<void> {
  if (!keys.length) return;
  await db.update(studentBadges).set({ seenAt: new Date() })
    .where(and(eq(studentBadges.studentId, studentId), inArray(studentBadges.badgeKey, keys), isNull(studentBadges.seenAt)));
}

/** 이름 옆에 보여 줄 대표 배지. 내가 받은 배지만 고를 수 있다. null이면 떼기 */
export async function setDisplayedBadge(db: Db, studentId: string, key: string | null): Promise<Result> {
  if (key !== null) {
    const [own] = await db.select({ key: studentBadges.badgeKey }).from(studentBadges).where(and(eq(studentBadges.studentId, studentId), eq(studentBadges.badgeKey, key)));
    if (!own) return { ok: false, message: "아직 받지 않은 배지예요." };
  }
  await db.update(students).set({ displayedBadgeKey: key, updatedAt: new Date() }).where(eq(students.id, studentId));
  return { ok: true };
}

export type CompetencySource = { title: string; times: number; points: number };

/** 역량별 합계와 "어떤 일을 하며 쌓였는지" */
export async function competencyStory(db: Db, studentId: string): Promise<Record<string, { total: number; sources: CompetencySource[] }>> {
  const [events, tasks, posted] = await Promise.all([db.select({ key: competencyEvents.competencyKey, points: competencyEvents.points, source: competencyEvents.source })
    .from(competencyEvents).where(eq(competencyEvents.studentId, studentId)),
  db.select({ id: taskSubmissions.id, title: basicJobTasks.title }).from(taskSubmissions)
    .innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey)).where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.status, "confirmed"))),
  db.select({ id: postingApplications.id, title: postings.title }).from(postingApplications)
    .innerJoin(postings, eq(postings.id, postingApplications.postingId)).where(and(eq(postingApplications.studentId, studentId), eq(postingApplications.status, "confirmed")))]);
  const titles = new Map<string, string>([...tasks.map((t) => [`task:${t.id}`, t.title] as const), ...posted.map((p) => [`posting:${p.id}`, p.title] as const)]);
  const out: Record<string, { total: number; sources: CompetencySource[] }> = {};
  for (const e of events) {
    const entry = (out[e.key] ??= { total: 0, sources: [] });
    entry.total += e.points;
    const title = titles.get(e.source) ?? "그 밖의 활동";
    const found = entry.sources.find((s) => s.title === title);
    if (found) { found.times += 1; found.points += e.points; } else entry.sources.push({ title, times: 1, points: e.points });
  }
  for (const entry of Object.values(out)) entry.sources.sort((a, b) => b.points - a.points || a.title.localeCompare(b.title, "ko"));
  return out;
}
