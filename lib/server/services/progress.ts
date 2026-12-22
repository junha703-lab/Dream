// 학생 진행도를 모아 해금 규칙을 적용한다. 페이지를 열 때마다 불러도 안전하다(이미 열린 기능은 건너뜀).
import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, competencyEvents, featureUnlocks, studentBadges, studentProgress, students, taskSubmissions, transactions } from "../db/schema.ts";
import { voyageDay, type VoyageDay } from "../../odyssey/calendar.ts";
import { growthStage } from "../../odyssey/hero.ts";
import { dueUnlocks, type ProgressSnapshot } from "../../odyssey/unlocks.ts";
import { FEATURES, TESTER, isFeatureKey, type FeatureKey } from "../../odyssey/config.ts";
import { awardBadges } from "./growth.ts";

export async function classVoyage(db: Db, classId: string, today: string): Promise<VoyageDay> {
  const [row] = await db.select({ startDate: classrooms.startDate }).from(classrooms).where(eq(classrooms.id, classId));
  return voyageDay(row?.startDate ?? null, today);
}

export async function progressSnapshot(db: Db, studentId: string, day: number): Promise<ProgressSnapshot> {
  return (await loadProgress(db, studentId, day)).snapshot;
}

/** 경험치로 세는 '번 꿈'. 저축한 돈 찾기나 상점 환불은 번 돈이 아니다. 출석 취소는 음수라 저절로 빠진다 */
const EARNED_KINDS = ["attendance", "salary", "first_salary", "job_reward", "extra_task", "interest", "safety_bonus"];

/** 진행도와 저장된 성장단계. 서로 기다릴 필요가 없는 조회라 한꺼번에 보낸다 */
async function loadProgress(db: Db, studentId: string, day: number): Promise<{ snapshot: ProgressSnapshot; savedStage: number | null; tester: boolean }> {
  const [[p], [s], [distinct], [badges], [earned]] = await Promise.all([
    db.select().from(studentProgress).where(eq(studentProgress.studentId, studentId)),
    db.select({ savings: students.savings, tester: students.tester }).from(students).where(eq(students.id, studentId)),
    db.select({ n: sql<number>`count(distinct ${taskSubmissions.taskKey})::int`, days: sql<number>`count(distinct ${taskSubmissions.day})::int` }).from(taskSubmissions)
      .where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.status, "confirmed"))),
    db.select({ n: sql<number>`count(*)::int` }).from(studentBadges).where(eq(studentBadges.studentId, studentId)),
    db.select({ total: sql<number>`coalesce(sum(${transactions.cashDelta} + ${transactions.savingsDelta}), 0)::int` }).from(transactions)
      .where(and(eq(transactions.studentId, studentId), inArray(transactions.kind, EARNED_KINDS))),
  ]);
  const snapshot: ProgressSnapshot = {
    basicTasksConfirmed: p?.basicTasksConfirmed ?? 0,
    postingsCompleted: p?.postingsCompleted ?? 0,
    // 서로 다른 업무 = 기본업무 종류 수 + 공고 업무 수 (공고는 매번 다른 일)
    distinctActivities: (distinct?.n ?? 0) + (p?.postingsCompleted ?? 0),
    firstSalaryReceived: p?.firstSalaryReceived ?? false,
    firstSavingDone: p?.firstSavingDone ?? false,
    savings: s?.savings ?? 0,
    savingGoalReached: p?.savingGoalReached ?? false,
    badgesEarned: badges?.n ?? 0,
    earned: earned?.total ?? 0,
    workDays: distinct?.days ?? 0,
    donations: p?.donationCount ?? 0,
    day,
  };
  const tester = s?.tester ?? false;
  // 테스트 계정은 레벨로 잠긴 소품·배경도 모두 볼 수 있게 최고 레벨로 본다
  if (tester) { snapshot.earned = TESTER.earned; snapshot.workDays = Math.max(2, snapshot.workDays); }
  return { snapshot, savedStage: p?.growthStage ?? null, tester };
}

/** 열린 기능(교사가 다시 잠근 것은 제외)과 모든 기록 */
export async function unlockRows(db: Db, studentId: string) {
  return db.select().from(featureUnlocks).where(eq(featureUnlocks.studentId, studentId)).orderBy(featureUnlocks.unlockedAt);
}

export function openFeatures(rows: { featureKey: string; teacherLocked: boolean }[]): Set<FeatureKey> {
  return new Set(rows.filter((r) => !r.teacherLocked && isFeatureKey(r.featureKey)).map((r) => r.featureKey as FeatureKey));
}

/** 배지를 지급한 뒤 해금 규칙을 적용하고 성장단계를 다시 계산한다. 새로 열린 기능을 돌려준다. */
export async function syncUnlocks(db: Db, studentId: string, day: number): Promise<FeatureKey[]> {
  return (await syncProgress(db, studentId, day)).unlocked;
}

/** syncUnlocks와 같은 일을 하고, 화면에 필요한 열린 기능과 진행도까지 돌려준다(같은 것을 다시 조회하지 않게) */
export async function syncProgress(db: Db, studentId: string, day: number): Promise<{ unlocked: FeatureKey[]; open: Set<FeatureKey>; progress: ProgressSnapshot }> {
  const load = () => Promise.all([unlockRows(db, studentId), loadProgress(db, studentId, day)]);
  const [awarded, first] = await Promise.all([awardBadges(db, studentId, day), load()]);
  // 새 배지를 받았으면 배지 수가 달라졌으니 다시 읽는다(드문 일)
  const [rows, { snapshot, savedStage, tester }] = awarded.length ? await load() : first;
  const known = new Set(rows.map((r) => r.featureKey)); // 교사가 잠근 것도 자동으로 다시 열지 않는다
  const due = tester ? FEATURES.filter((f) => !known.has(f)).map((feature) => ({ feature, reason: TESTER.reason })) : dueUnlocks(snapshot, known);
  if (due.length) {
    await db.insert(featureUnlocks)
      .values(due.map((d) => ({ studentId, featureKey: d.feature, unlockReason: d.reason, ...(tester ? { seenAt: new Date() } : {}) })))
      .onConflictDoNothing();
  }
  const open = openFeatures([...rows, ...due.map((d) => ({ featureKey: d.feature, teacherLocked: false }))]);
  const stage = growthStage(snapshot);
  if (savedStage !== stage) await db.update(studentProgress).set({ growthStage: stage, updatedAt: new Date() }).where(eq(studentProgress.studentId, studentId));
  return { unlocked: due.map((d) => d.feature), open, progress: snapshot };
}

export async function unseenUnlocks(db: Db, studentId: string): Promise<FeatureKey[]> {
  const rows = await db.select({ featureKey: featureUnlocks.featureKey }).from(featureUnlocks)
    .where(and(eq(featureUnlocks.studentId, studentId), isNull(featureUnlocks.seenAt), eq(featureUnlocks.teacherLocked, false)))
    .orderBy(featureUnlocks.unlockedAt);
  return rows.map((r) => r.featureKey).filter(isFeatureKey);
}

export async function markUnlocksSeen(db: Db, studentId: string): Promise<void> {
  await db.update(featureUnlocks).set({ seenAt: new Date() }).where(and(eq(featureUnlocks.studentId, studentId), isNull(featureUnlocks.seenAt)));
}

/** 레벨업 축하를 본 레벨을 남긴다. 낮아지지는 않는다 */
export async function markLevelSeen(db: Db, studentId: string, level: number): Promise<void> {
  await db.update(studentProgress).set({ levelSeen: level }).where(and(eq(studentProgress.studentId, studentId), lt(studentProgress.levelSeen, level)));
}

export async function recentTransactions(db: Db, studentId: string, limit = 30) {
  return db.select().from(transactions).where(eq(transactions.studentId, studentId)).orderBy(desc(transactions.id)).limit(limit);
}

export async function competencyTotals(db: Db, studentId: string): Promise<Record<string, number>> {
  const rows = await db.select({ key: competencyEvents.competencyKey, total: sql<number>`sum(${competencyEvents.points})::int` })
    .from(competencyEvents).where(eq(competencyEvents.studentId, studentId)).groupBy(competencyEvents.competencyKey);
  return Object.fromEntries(rows.map((r) => [r.key, r.total]));
}
