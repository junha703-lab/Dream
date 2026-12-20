// 학생 진행도를 모아 해금 규칙을 적용한다. 페이지를 열 때마다 불러도 안전하다(이미 열린 기능은 건너뜀).
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, competencyEvents, featureUnlocks, studentBadges, studentProgress, students, taskSubmissions, transactions } from "../db/schema.ts";
import { voyageDay, type VoyageDay } from "../../odyssey/calendar.ts";
import { dueUnlocks, growthStage, type ProgressSnapshot } from "../../odyssey/unlocks.ts";
import { isFeatureKey, type FeatureKey } from "../../odyssey/config.ts";
import { awardBadges } from "./growth.ts";

export async function classVoyage(db: Db, classId: string, today: string): Promise<VoyageDay> {
  const [row] = await db.select({ startDate: classrooms.startDate }).from(classrooms).where(eq(classrooms.id, classId));
  return voyageDay(row?.startDate ?? null, today);
}

export async function progressSnapshot(db: Db, studentId: string, day: number): Promise<ProgressSnapshot> {
  const [p] = await db.select().from(studentProgress).where(eq(studentProgress.studentId, studentId));
  const [s] = await db.select({ savings: students.savings }).from(students).where(eq(students.id, studentId));
  const [distinct] = await db
    .select({ n: sql<number>`count(distinct ${taskSubmissions.taskKey})::int` })
    .from(taskSubmissions)
    .where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.status, "confirmed")));
  const [badges] = await db.select({ n: sql<number>`count(*)::int` }).from(studentBadges).where(eq(studentBadges.studentId, studentId));
  return {
    basicTasksConfirmed: p?.basicTasksConfirmed ?? 0,
    postingsCompleted: p?.postingsCompleted ?? 0,
    // 서로 다른 업무 = 기본업무 종류 수 + 공고 업무 수 (공고는 매번 다른 일)
    distinctActivities: (distinct?.n ?? 0) + (p?.postingsCompleted ?? 0),
    firstSalaryReceived: p?.firstSalaryReceived ?? false,
    firstSavingDone: p?.firstSavingDone ?? false,
    savings: s?.savings ?? 0,
    savingGoalReached: p?.savingGoalReached ?? false,
    badgesEarned: badges?.n ?? 0,
    donations: p?.donationCount ?? 0,
    day,
  };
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
  await awardBadges(db, studentId, day);
  const rows = await unlockRows(db, studentId);
  const known = new Set(rows.map((r) => r.featureKey)); // 교사가 잠근 것도 자동으로 다시 열지 않는다
  const snapshot = await progressSnapshot(db, studentId, day);
  const due = dueUnlocks(snapshot, known);
  if (due.length) {
    await db.insert(featureUnlocks)
      .values(due.map((d) => ({ studentId, featureKey: d.feature, unlockReason: d.reason })))
      .onConflictDoNothing();
  }
  const open = openFeatures([...rows, ...due.map((d) => ({ featureKey: d.feature, teacherLocked: false }))]);
  const stage = growthStage(open, snapshot.donations, snapshot.badgesEarned);
  await db.update(studentProgress).set({ growthStage: stage, updatedAt: new Date() }).where(eq(studentProgress.studentId, studentId));
  return due.map((d) => d.feature);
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

export async function recentTransactions(db: Db, studentId: string, limit = 30) {
  return db.select().from(transactions).where(eq(transactions.studentId, studentId)).orderBy(desc(transactions.id)).limit(limit);
}

export async function competencyTotals(db: Db, studentId: string): Promise<Record<string, number>> {
  const rows = await db.select({ key: competencyEvents.competencyKey, total: sql<number>`sum(${competencyEvents.points})::int` })
    .from(competencyEvents).where(eq(competencyEvents.studentId, studentId)).groupBy(competencyEvents.competencyKey);
  return Object.fromEntries(rows.map((r) => [r.key, r.total]));
}
