// 직업별 기본업무: 우리 반이 지금 쓰는 업무, 친구에게서 이어받기, 선생님의 통계와 교체.
import { and, asc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { basicJobTasks, classTaskChoices, jobs, students, taskSubmissions } from "../db/schema.ts";
import { addDays, isSchoolDay, type VoyageDay } from "../../odyssey/calendar.ts";
import { passedTasks, rarelyPicked, TASK_LINKS, type Passed } from "../../odyssey/tasks.ts";
import type { Result } from "./student.ts";

/** 우리 반 업무 전체와 지금 쓰는지 여부. 선생님이 바꾼 것이 기본값보다 먼저다. 옛 업무는 빠진다 */
export async function classTasks(db: Db, classId: string | null, jobCode?: string) {
  const [rows, choices] = await Promise.all([
    db.select().from(basicJobTasks).where(and(ne(basicJobTasks.status, "retired"), jobCode ? eq(basicJobTasks.jobCode, jobCode) : undefined)).orderBy(asc(basicJobTasks.sortOrder)),
    classId ? db.select().from(classTaskChoices).where(eq(classTaskChoices.classId, classId)) : [],
  ]);
  const byKey = new Map(choices.map((c) => [c.taskKey, c]));
  return rows.map((t) => ({ ...t, active: byKey.get(t.key)?.active ?? t.status === "use", changedAt: byKey.get(t.key)?.updatedAt ?? null }));
}

/** 바로 앞 등교일이 항해 며칠째인지(없으면 0) */
function previousSchoolDay(voyage: VoyageDay): number {
  for (let back = 1; back < voyage.day; back += 1) if (isSchoolDay(addDays(voyage.date, -back))) return voyage.day - back;
  return 0;
}

/** 오늘(또는 바로 앞 등교일)에 친구가 끝낸 일에서 이어받을 업무. 친구 이름은 싣지 않고 직업만 알려 준다 */
export async function passedToMe(db: Db, student: { id: string; classId: string }, active: string[], voyage: VoyageDay): Promise<(Passed & { fromTitle: string })[]> {
  const sources = Object.keys(TASK_LINKS).filter((key) => TASK_LINKS[key].some((to) => active.includes(to)));
  if (!sources.length || voyage.phase !== "sailing") return [];
  const since = Math.max(1, previousSchoolDay(voyage));
  const recent = and(gte(taskSubmissions.day, since), ne(taskSubmissions.status, "returned"));
  const [friends, mine] = await Promise.all([
    db.select({ taskKey: taskSubmissions.taskKey, title: basicJobTasks.title, jobTitle: jobs.title, at: taskSubmissions.submittedAt }).from(taskSubmissions)
      .innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey)).innerJoin(jobs, eq(jobs.code, basicJobTasks.jobCode))
      .where(and(eq(students.classId, student.classId), eq(students.accountStatus, "active"), eq(students.tester, false), ne(students.id, student.id), inArray(taskSubmissions.taskKey, sources), recent)),
    db.select({ taskKey: taskSubmissions.taskKey, at: taskSubmissions.submittedAt }).from(taskSubmissions).where(and(eq(taskSubmissions.studentId, student.id), recent)),
  ]);
  const titles = new Map(friends.map((f) => [f.taskKey, f.title]));
  return passedTasks(active, friends.map((f) => ({ ...f, at: f.at.getTime() })), mine.map((m) => ({ ...m, at: m.at.getTime() })))
    .map((p) => ({ ...p, fromTitle: titles.get(p.fromTask) ?? "" }));
}

/** 직업마다 업무를 몇 번 골랐는지(돌려보낸 기록은 빼고). 이번 주·지난주·지지난주 */
export async function taskStats(db: Db, classId: string, week: number, now: Date = new Date()) {
  const [tasks, jobRows, counts, workers] = await Promise.all([
    classTasks(db, classId),
    db.select({ code: jobs.code, title: jobs.title, icon: jobs.icon, active: jobs.active }).from(jobs).orderBy(asc(jobs.worldKey), asc(jobs.title)),
    db.select({ taskKey: taskSubmissions.taskKey, week: taskSubmissions.week, n: sql<number>`count(*)::int` }).from(taskSubmissions).innerJoin(students, eq(students.id, taskSubmissions.studentId))
      .where(and(eq(students.classId, classId), eq(students.tester, false), ne(taskSubmissions.status, "returned"), inArray(taskSubmissions.week, [week, week - 1, week - 2]))).groupBy(taskSubmissions.taskKey, taskSubmissions.week),
    db.select({ code: students.jobCode, n: sql<number>`count(*)::int` }).from(students).where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false))).groupBy(students.jobCode),
  ]);
  const times = (key: string, w: number) => counts.find((c) => c.taskKey === key && c.week === w)?.n ?? 0;
  const fresh = now.getTime() - 14 * 24 * 60 * 60 * 1000;
  return jobRows.map((job) => {
    const rows = tasks.filter((t) => t.jobCode === job.code).map((t) => ({ ...t, thisWeek: times(t.key, week), lastWeek: times(t.key, week - 1), weekBefore: times(t.key, week - 2) }));
    const total = { lastWeek: rows.reduce((n, t) => n + t.lastWeek, 0), weekBefore: rows.reduce((n, t) => n + t.weekBefore, 0) };
    return {
      ...job, workers: workers.find((w) => w.code === job.code)?.n ?? 0,
      using: rows.filter((t) => t.active).map((t) => ({ ...t, rare: rarelyPicked({ ...t, isNew: Boolean(t.changedAt && t.changedAt.getTime() > fresh) }, total) })),
      resting: rows.filter((t) => !t.active),
    };
  }).filter((job) => job.active || job.workers > 0);
}

/** 쓰던 업무를 쉬게 하고 쉬던 업무를 넣는다. 지난 기록과 받은 점수는 그대로 남는다 */
export async function swapTask(db: Db, classId: string, outKey: string, inKey: string): Promise<Result<{ out: string; in: string }>> {
  return db.transaction(async (raw): Promise<Result<{ out: string; in: string }>> => {
    const tx = raw as unknown as Db;
    const tasks = await classTasks(tx, classId);
    const out = tasks.find((t) => t.key === outKey); const next = tasks.find((t) => t.key === inKey);
    if (!out || !next || out.jobCode !== next.jobCode) return { ok: false, message: "바꿔 넣을 업무를 골라 주세요." };
    if (!out.active || next.active) return { ok: false, message: "이미 바뀌었어요. 화면을 새로 고쳐 주세요." };
    if (out.required) return { ok: false, message: "매일 하는 고정 업무는 바꿀 수 없어요." };
    for (const [taskKey, active] of [[outKey, false], [inKey, true]] as const) {
      await tx.insert(classTaskChoices).values({ classId, taskKey, active }).onConflictDoUpdate({ target: [classTaskChoices.classId, classTaskChoices.taskKey], set: { active, updatedAt: new Date() } });
    }
    return { ok: true, out: out.title, in: next.title };
  });
}
