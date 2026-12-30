// 5단계 마무리: 친구 확인, 이번 주 생각, 항해 일지·수료 카드, 교사 리포트, 직업별 주급, 공고 템플릿.
// 학생 함수는 로그인한 학생 ID만, 교사 함수는 교사의 학급 ID만 받는다.
import { and, asc, count, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/client.ts";
import {
  basicJobTasks, classJobSalaries, classrooms, communityGoals, competencyEvents, donations, featureUnlocks, jobs, postingApplications, postingTemplates, postings,
  studentBadges, studentProgress, students, taskSubmissions, transactions, weeklyReflections,
} from "../db/schema.ts";
import { workPhotos } from "../db/schema.ts";
import { careSignals, checkReflection, checkSalary } from "../../odyssey/journey.ts";
import { checkPosting, roomFor, type PostingInput } from "../../odyssey/life.ts";
import { BADGES, type BadgeKey } from "../../odyssey/badges.ts";
import { addDays, type VoyageDay } from "../../odyssey/calendar.ts";
import { COMPETENCIES, PROGRAM_DAYS, PROGRAM_WEEKS, type FeatureKey } from "../../odyssey/config.ts";
import { classVoyage } from "./progress.ts";
import { createPosting } from "./life.ts";
import { getStudent, type Result } from "./student.ts";
import { bestSavings } from "./world.ts";
import { decideSubmission } from "./teacher.ts";

// ── 친구 확인 ─────────────────────────────────────────

/** 나에게 확인을 부탁한 친구의 업무 */
export async function peerQueue(db: Db, studentId: string) {
  return db.select({ id: taskSubmissions.id, name: students.displayName, title: basicJobTasks.title, summary: taskSubmissions.summary, day: taskSubmissions.day, photoId: workPhotos.id })
    .from(taskSubmissions).leftJoin(workPhotos, eq(workPhotos.submissionId, taskSubmissions.id)).innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey))
    .where(and(eq(taskSubmissions.verifierStudentId, studentId), eq(taskSubmissions.status, "pending"), eq(students.accountStatus, "active"))).orderBy(asc(taskSubmissions.submittedAt));
}

export async function reviewAsFriend(db: Db, studentId: string, submissionId: string, decision: "confirm" | "return", feedback: string, today: string): Promise<Result> {
  const [sub] = await db.select({ id: taskSubmissions.id, studentId: taskSubmissions.studentId, status: taskSubmissions.status, day: taskSubmissions.day, jobCode: basicJobTasks.jobCode, classId: students.classId, verifierId: taskSubmissions.verifierStudentId })
    .from(taskSubmissions).innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey))
    .where(eq(taskSubmissions.id, submissionId));
  if (!sub || sub.verifierId !== studentId || sub.studentId === studentId) return { ok: false, message: "나에게 온 확인 요청이 아니에요." };
  const result = await decideSubmission(db, sub, studentId, decision, feedback, (await classVoyage(db, sub.classId, today)).day);
  return result.ok ? { ok: true } : result;
}

/** 교사용: 친구가 확인을 끝낸 최근 업무 */
export async function recentFriendReviews(db: Db, classId: string, limit = 10) {
  const friend = alias(students, "friend");
  return db.select({ id: taskSubmissions.id, name: students.displayName, number: students.studentNumber, friendName: friend.displayName, title: basicJobTasks.title, summary: taskSubmissions.summary, status: taskSubmissions.status, day: taskSubmissions.day })
    .from(taskSubmissions).innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey))
    .innerJoin(friend, eq(friend.id, taskSubmissions.verifierStudentId))
    .where(and(eq(students.classId, classId), ne(taskSubmissions.status, "pending"), eq(taskSubmissions.reviewerId, taskSubmissions.verifierStudentId)))
    .orderBy(desc(taskSubmissions.reviewedAt)).limit(limit);
}

// ── 이번 주 생각 ──────────────────────────────────────

export async function myReflections(db: Db, studentId: string) {
  return db.select({ week: weeklyReflections.week, body: weeklyReflections.body }).from(weeklyReflections).where(eq(weeklyReflections.studentId, studentId)).orderBy(asc(weeklyReflections.week));
}

/** 이번 주 생각 쓰기·고치기. 지난주 것은 바꾸지 않는다 */
export async function saveReflection(db: Db, studentId: string, body: string, today: string): Promise<Result> {
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const voyage = await classVoyage(db, student.classId, today);
  const check = checkReflection(body, voyage.phase);
  if (!check.ok) return check;
  await db.insert(weeklyReflections).values({ studentId, week: voyage.week, body: body.trim() })
    .onConflictDoUpdate({ target: [weeklyReflections.studentId, weeklyReflections.week], set: { body: body.trim(), updatedAt: new Date() } });
  return { ok: true };
}

export async function classReflections(db: Db, classId: string, week: number) {
  return db.select({ id: students.id, number: students.studentNumber, name: students.displayName, body: weeklyReflections.body })
    .from(weeklyReflections).innerJoin(students, eq(students.id, weeklyReflections.studentId))
    .where(and(eq(students.classId, classId), eq(weeklyReflections.week, week))).orderBy(asc(students.studentNumber));
}

// ── 항해 일지·수료 카드 ───────────────────────────────

const EARNING_KINDS = ["first_salary", "salary", "job_reward", "extra_task"];

/** 항해 일지: 내가 해 본 일과 돈의 흐름 */
export async function voyageLog(db: Db, studentId: string) {
  const tasks = await db.select({ title: basicJobTasks.title, times: count() }).from(taskSubmissions).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey))
    .where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.status, "confirmed"))).groupBy(basicJobTasks.title).orderBy(desc(count()), asc(basicJobTasks.title));
  const posted = await db.select({ icon: postings.icon, title: postings.title, day: postingApplications.day }).from(postingApplications).innerJoin(postings, eq(postings.id, postingApplications.postingId))
    .where(and(eq(postingApplications.studentId, studentId), eq(postingApplications.status, "confirmed"))).orderBy(asc(postingApplications.day));
  const [earned] = await db.select({ total: sql<number>`coalesce(sum(${transactions.cashDelta}), 0)::int` }).from(transactions)
    .where(and(eq(transactions.studentId, studentId), inArray(transactions.kind, EARNING_KINDS)));
  const goals = await db.selectDistinct({ title: communityGoals.title }).from(donations).innerJoin(communityGoals, eq(communityGoals.id, donations.goalId))
    .where(and(eq(donations.studentId, studentId), eq(communityGoals.status, "achieved")));
  return { tasks, postings: posted, earned: earned?.total ?? 0, bestSavings: await bestSavings(db, studentId), goals: goals.map((g) => g.title) };
}

export type CompletionCard = {
  id: string; name: string; number: number; className: string; startDate: string | null; endDate: string | null;
  jobTitle: string | null; jobIcon: string | null; hair: string; background: string;
  tasks: number; postings: number; worlds: number; donations: number; badges: BadgeKey[]; strengths: string[]; sentence: string | null;
};

/** 수료 카드. 다른 사람이 봐도 되는 내용만 담는다(금액은 싣지 않음). studentId를 주면 그 학생 것만 */
export async function completionCards(db: Db, classId: string, studentId?: string): Promise<CompletionCard[]> {
  const rows = await db.select({
    id: students.id, name: students.displayName, number: students.studentNumber, className: classrooms.name, startDate: classrooms.startDate,
    jobTitle: jobs.title, jobIcon: jobs.icon, hair: students.avatarHair, background: students.avatarBackground,
    tasks: studentProgress.basicTasksConfirmed, postings: studentProgress.postingsCompleted, donations: studentProgress.donationCount,
  }).from(students).innerJoin(classrooms, eq(classrooms.id, students.classId)).innerJoin(studentProgress, eq(studentProgress.studentId, students.id)).leftJoin(jobs, eq(jobs.code, students.jobCode))
    .where(and(eq(students.classId, classId), studentId ? eq(students.id, studentId) : and(eq(students.accountStatus, "active"), eq(students.tester, false)))).orderBy(asc(students.studentNumber));
  const ids = rows.map((r) => r.id);
  if (!ids.length) return [];
  const badges = await db.select({ id: studentBadges.studentId, key: studentBadges.badgeKey }).from(studentBadges).where(inArray(studentBadges.studentId, ids));
  const points = await db.select({ id: competencyEvents.studentId, key: competencyEvents.competencyKey, total: sql<number>`sum(${competencyEvents.points})::int` }).from(competencyEvents)
    .where(inArray(competencyEvents.studentId, ids)).groupBy(competencyEvents.studentId, competencyEvents.competencyKey);
  const taskWorlds = await db.selectDistinct({ id: taskSubmissions.studentId, world: jobs.worldKey }).from(taskSubmissions)
    .innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey)).innerJoin(jobs, eq(jobs.code, basicJobTasks.jobCode))
    .where(and(inArray(taskSubmissions.studentId, ids), eq(taskSubmissions.status, "confirmed")));
  const postingWorlds = await db.selectDistinct({ id: postingApplications.studentId, world: postings.worldKey }).from(postingApplications)
    .innerJoin(postings, eq(postings.id, postingApplications.postingId)).where(and(inArray(postingApplications.studentId, ids), eq(postingApplications.status, "confirmed")));
  // 마지막 주에 쓴 한 문장만 카드에 싣는다. 다른 주의 생각은 본인과 교사만 본다
  const sentences = await db.select({ id: weeklyReflections.studentId, body: weeklyReflections.body }).from(weeklyReflections).where(and(inArray(weeklyReflections.studentId, ids), eq(weeklyReflections.week, PROGRAM_WEEKS)));
  return rows.map((r) => {
    const mine = points.filter((p) => p.id === r.id);
    const max = Math.max(0, ...mine.map((p) => p.total));
    return {
      ...r, endDate: r.startDate ? addDays(r.startDate, PROGRAM_DAYS - 1) : null,
      worlds: new Set([...taskWorlds, ...postingWorlds].filter((w) => w.id === r.id && w.world).map((w) => w.world)).size,
      badges: BADGES.filter((key) => badges.some((b) => b.id === r.id && b.key === key)),
      strengths: max ? COMPETENCIES.filter((c) => mine.some((p) => p.key === c.key && p.total === max)).map((c) => c.name) : [],
      sentence: sentences.find((s) => s.id === r.id)?.body ?? null,
    };
  });
}

// ── 교사 리포트 ───────────────────────────────────────

export async function classReport(db: Db, classId: string, voyage: VoyageDay) {
  const rows = await db.select({
    id: students.id, number: students.studentNumber, name: students.displayName, firstLogin: students.firstLogin, jobTitle: jobs.title,
    stage: sql<number>`coalesce(${studentProgress.stageOverride}, ${studentProgress.growthStage})::int`,
    tasks: studentProgress.basicTasksConfirmed, postings: studentProgress.postingsCompleted, donations: studentProgress.donationCount, saved: studentProgress.firstSavingDone,
  }).from(students).innerJoin(studentProgress, eq(studentProgress.studentId, students.id)).leftJoin(jobs, eq(jobs.code, students.jobCode))
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false))).orderBy(asc(students.studentNumber));
  const ids = rows.map((r) => r.id);
  if (!ids.length) return { rows: [], open: {} as Partial<Record<FeatureKey, number>> };
  const week = await db.select({ id: taskSubmissions.studentId, n: count() }).from(taskSubmissions)
    .where(and(inArray(taskSubmissions.studentId, ids), eq(taskSubmissions.week, voyage.week), inArray(taskSubmissions.status, ["pending", "confirmed"]))).groupBy(taskSubmissions.studentId);
  const badges = await db.select({ id: studentBadges.studentId, n: count() }).from(studentBadges).where(inArray(studentBadges.studentId, ids)).groupBy(studentBadges.studentId);
  const thoughts = await db.select({ id: weeklyReflections.studentId, n: count() }).from(weeklyReflections).where(inArray(weeklyReflections.studentId, ids)).groupBy(weeklyReflections.studentId);
  const unlocks = await db.select({ key: featureUnlocks.featureKey, n: count() }).from(featureUnlocks)
    .where(and(inArray(featureUnlocks.studentId, ids), eq(featureUnlocks.teacherLocked, false))).groupBy(featureUnlocks.featureKey);
  const pick = (list: { id: string; n: number }[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  return {
    rows: rows.map((r) => {
      const tasksThisWeek = pick(week, r.id);
      return { ...r, tasksThisWeek, badges: pick(badges, r.id), thoughts: pick(thoughts, r.id),
        care: careSignals({ phase: voyage.phase, day: voyage.day, firstLogin: r.firstLogin, hasJob: Boolean(r.jobTitle), tasksThisWeek, postings: r.postings, saved: r.saved }) };
    }),
    open: Object.fromEntries(unlocks.map((u) => [u.key, u.n])) as Partial<Record<FeatureKey, number>>,
  };
}

// ── 직업별 주급 ───────────────────────────────────────

export async function classSalaries(db: Db, classId: string) {
  return db.select({ code: jobs.code, title: jobs.title, icon: jobs.icon, salary: sql<number>`coalesce(${classJobSalaries.salary}, ${jobs.salary})::int` })
    .from(jobs).leftJoin(classJobSalaries, and(eq(classJobSalaries.jobCode, jobs.code), eq(classJobSalaries.classId, classId))).where(eq(jobs.active, true)).orderBy(asc(jobs.worldKey), asc(jobs.title));
}

export async function setSalaries(db: Db, classId: string, input: Record<string, number>): Promise<Result> {
  const known = await classSalaries(db, classId);
  const values: { classId: string; jobCode: string; salary: number }[] = [];
  for (const job of known) {
    if (!Object.hasOwn(input, job.code)) continue;
    const check = checkSalary(input[job.code]);
    if (!check.ok) return { ok: false, message: `${job.title}: ${check.message}` };
    values.push({ classId, jobCode: job.code, salary: input[job.code] });
  }
  if (!values.length) return { ok: false, message: "바꿀 직업이 없어요." };
  await db.insert(classJobSalaries).values(values).onConflictDoUpdate({ target: [classJobSalaries.classId, classJobSalaries.jobCode], set: { salary: sql`excluded.salary`, updatedAt: new Date() } });
  return { ok: true };
}

// ── 공고 템플릿 ───────────────────────────────────────

export const MAX_TEMPLATES = 30;

export async function postingTemplateList(db: Db, classId: string) {
  return db.select().from(postingTemplates).where(eq(postingTemplates.classId, classId)).orderBy(asc(postingTemplates.title));
}

/** 같은 이름의 템플릿이 있으면 새 내용으로 바꾼다 */
export async function saveTemplate(db: Db, classId: string, input: PostingInput & { icon?: string }): Promise<Result> {
  const check = checkPosting(input);
  if (!check.ok) return check;
  const list = await postingTemplateList(db, classId);
  const title = input.title.trim();
  if (list.length >= MAX_TEMPLATES && !list.some((t) => t.title === title)) return { ok: false, message: `템플릿은 ${MAX_TEMPLATES}개까지 저장할 수 있어요.` };
  const values = { description: input.description.trim(), icon: (input.icon || "🧭").slice(0, 4), reward: input.reward, capacity: input.capacity, worldKey: input.worldKey, competencies: input.competencies };
  await db.insert(postingTemplates).values({ classId, title, ...values }).onConflictDoUpdate({ target: [postingTemplates.classId, postingTemplates.title], set: values });
  return { ok: true };
}

export async function savePostingAsTemplate(db: Db, classId: string, postingId: string): Promise<Result> {
  const [p] = await db.select().from(postings).where(and(eq(postings.id, postingId), eq(postings.classId, classId)));
  if (!p) return { ok: false, message: "우리 반 공고가 아니에요." };
  return saveTemplate(db, classId, { ...p, worldKey: p.worldKey ?? "" });
}

export async function openFromTemplate(db: Db, teacher: { id: string; classId: string }, templateId: string, today: string, targetIds: readonly string[] = []): Promise<Result<{ title: string }>> {
  const [t] = await db.select().from(postingTemplates).where(and(eq(postingTemplates.id, templateId), eq(postingTemplates.classId, teacher.classId)));
  if (!t) return { ok: false, message: "템플릿을 다시 골라 주세요." };
  const result = await createPosting(db, teacher, { ...t, capacity: roomFor(t.capacity, targetIds) }, today, targetIds);
  return result.ok ? { ok: true, title: t.title } : result;
}

export async function deleteTemplate(db: Db, classId: string, templateId: string): Promise<Result> {
  const gone = await db.delete(postingTemplates).where(and(eq(postingTemplates.id, templateId), eq(postingTemplates.classId, classId))).returning({ id: postingTemplates.id });
  return gone.length ? { ok: true } : { ok: false, message: "이미 지운 템플릿이에요." };
}
