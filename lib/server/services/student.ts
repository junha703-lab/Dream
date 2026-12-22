// 학생이 하는 일: 직업 고르기, 기본업무 제출, 저축·찾기. 모든 함수는 로그인한 학생 ID만 받는다.
import { and, asc, count, desc, eq, isNotNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/client.ts";
import { basicJobTasks, classJobSalaries, classrooms, jobWorlds, jobs, studentBadges, studentProgress, students, taskSubmissions, workPhotos } from "../db/schema.ts";
import { checkSaving, checkWithdrawal } from "../../odyssey/economy.ts";
import { JOB_CAPACITY, ECONOMY, JOB_CHANGE_WEEK } from "../../odyssey/config.ts";
import { weekday } from "../../odyssey/calendar.ts";
import { DAILY } from "../../odyssey/tasks.ts";
import { checkPhoto, savePhoto } from "./photos.ts";
import { classTasks } from "./tasks.ts";
import { classVoyage, openFeatures, syncUnlocks, unlockRows } from "./progress.ts";
import { applyMoney, MoneyError } from "./money.ts";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

export async function getStudent(db: Db, studentId: string) {
  const [row] = await db
    .select({
      id: students.id, classId: students.classId, name: students.displayName, number: students.studentNumber,
      firstLogin: students.firstLogin, status: students.accountStatus, tester: students.tester, onboarded: students.onboarded,
      cash: students.cash, savings: students.savings, jobCode: students.jobCode, displayedBadgeKey: students.displayedBadgeKey,
      avatarHair: students.avatarHair, avatarBackground: students.avatarBackground,
      jobTitle: jobs.title, jobIcon: jobs.icon, jobDescription: jobs.description, jobWorld: jobWorlds.name,
      salary: sql<number>`coalesce(${classJobSalaries.salary}, ${jobs.salary}, ${ECONOMY.weeklySalary})::int`,
      stageOverride: studentProgress.stageOverride, levelSeen: sql<number>`coalesce(${studentProgress.levelSeen}, 1)::int`, startDate: classrooms.startDate,
    })
    .from(students)
    .innerJoin(classrooms, eq(classrooms.id, students.classId))
    .leftJoin(jobs, eq(jobs.code, students.jobCode))
    .leftJoin(jobWorlds, eq(jobWorlds.key, jobs.worldKey))
    .leftJoin(classJobSalaries, and(eq(classJobSalaries.classId, students.classId), eq(classJobSalaries.jobCode, students.jobCode)))
    .leftJoin(studentProgress, eq(studentProgress.studentId, students.id))
    .where(eq(students.id, studentId));
  return row ?? null;
}
export type StudentRow = NonNullable<Awaited<ReturnType<typeof getStudent>>>;

/** 직업 목록과 남은 자리. 한 직업은 2명까지다(학생이 아주 많아 모두 앉힐 수 없는 반만 필요한 만큼 늘린다) */
export async function jobChoices(db: Db, classId: string) {
  const all = await db.select({ code: jobs.code, title: jobs.title, icon: jobs.icon, description: jobs.description, world: jobWorlds.name, worldKey: jobs.worldKey })
    .from(jobs).innerJoin(jobWorlds, eq(jobWorlds.key, jobs.worldKey)).where(eq(jobs.active, true)).orderBy(jobWorlds.sortOrder, jobs.title);
  const taken = await db.select({ code: students.jobCode, n: count() }).from(students)
    .where(and(eq(students.classId, classId), isNotNull(students.jobCode), eq(students.tester, false))).groupBy(students.jobCode);
  const [{ n: classSize }] = await db.select({ n: count() }).from(students).where(and(eq(students.classId, classId), eq(students.tester, false)));
  const capacity = Math.max(JOB_CAPACITY, Math.ceil(classSize / Math.max(1, all.length)));
  const tasks = (await classTasks(db, classId)).filter((t) => t.active);
  return all.map((job) => {
    const used = taken.find((t) => t.code === job.code)?.n ?? 0;
    return { ...job, used, capacity, full: used >= capacity, tasks: tasks.filter((t) => t.jobCode === job.code).map((t) => ({ title: `${t.icon} ${t.title}`, description: t.description })) };
  });
}

export async function chooseJob(db: Db, studentId: string, jobCode: string): Promise<Result> {
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  if (student.jobCode) return { ok: false, message: "이미 직업을 골랐어요. 바꾸고 싶으면 선생님께 말해 주세요." };
  return db.transaction(async (raw): Promise<Result> => {
    const tx = raw as unknown as Db;
    // 첫날 모두가 한꺼번에 눌러도 정원을 넘지 않게 우리 반을 한 명씩 처리한다
    await tx.select({ id: classrooms.id }).from(classrooms).where(eq(classrooms.id, student.classId)).for("update");
    const choice = (await jobChoices(tx, student.classId)).find((job) => job.code === jobCode);
    if (!choice) return { ok: false, message: "직업을 다시 골라 주세요." };
    if (choice.full && !student.tester) return { ok: false, message: `${choice.title}은(는) 자리가 다 찼어요. 다른 직업을 골라 주세요.` };
    await tx.update(students).set({ jobCode, updatedAt: new Date() }).where(and(eq(students.id, studentId), sql`${students.jobCode} is null`));
    return { ok: true };
  });
}

/** 새 직업 찾기(5주차)에서 이 학생이 할 수 있는 것. 이미 바꿨는지는 '새로운 출발' 배지로 안다 */
export async function jobChangeState(db: Db, studentId: string, voyage: { phase: string; week: number }): Promise<"closed" | "open" | "done"> {
  if (voyage.phase !== "sailing" || voyage.week !== JOB_CHANGE_WEEK) return "closed";
  const [used] = await db.select({ key: studentBadges.badgeKey }).from(studentBadges).where(and(eq(studentBadges.studentId, studentId), eq(studentBadges.badgeKey, "new_job")));
  return used ? "done" : "open";
}

/** 새 직업 찾기: 학생이 스스로 직업을 한 번 바꾸고 배지를 받는다. 지금까지의 기록·돈·역량은 그대로 남는다 */
export async function changeMyJob(db: Db, studentId: string, jobCode: string, today: string): Promise<Result> {
  const student = await getStudent(db, studentId);
  if (!student?.jobCode) return { ok: false, message: "다시 로그인해 주세요." };
  const voyage = await classVoyage(db, student.classId, today);
  const state = await jobChangeState(db, studentId, voyage);
  if (state === "closed") return { ok: false, message: `새 직업 찾기는 ${JOB_CHANGE_WEEK}주차에만 할 수 있어요.` };
  if (state === "done") return { ok: false, message: "이미 직업을 바꿨어요. 더 바꾸고 싶으면 선생님께 말해 주세요." };
  if (jobCode === student.jobCode) return { ok: false, message: "지금과 다른 직업을 골라 주세요." };
  return db.transaction(async (raw): Promise<Result> => {
    const tx = raw as unknown as Db;
    // 여러 친구가 동시에 눌러도 정원을 넘지 않게 우리 반을 한 명씩 처리한다
    await tx.select({ id: classrooms.id }).from(classrooms).where(eq(classrooms.id, student.classId)).for("update");
    const choice = (await jobChoices(tx, student.classId)).find((job) => job.code === jobCode);
    if (!choice) return { ok: false, message: "직업을 다시 골라 주세요." };
    if (choice.full && !student.tester) return { ok: false, message: `${choice.title}은(는) 자리가 다 찼어요. 다른 직업을 골라 주세요.` };
    const first = await tx.insert(studentBadges).values({ studentId, badgeKey: "new_job", day: voyage.day }).onConflictDoNothing().returning({ key: studentBadges.badgeKey });
    if (!first.length) return { ok: false, message: "이미 직업을 바꿨어요." };
    await tx.update(students).set({ jobCode, updatedAt: new Date() }).where(eq(students.id, studentId));
    return { ok: true };
  });
}

export async function finishOnboarding(db: Db, studentId: string): Promise<void> {
  await db.update(students).set({ onboarded: true, updatedAt: new Date() }).where(and(eq(students.id, studentId), isNotNull(students.jobCode)));
}

/** 지금 쓰는 업무만. 학급을 주면 선생님이 바꿔 넣은 것까지 반영한다 */
export async function tasksForJob(db: Db, jobCode: string | null, classId: string | null = null) {
  if (!jobCode) return [];
  return (await classTasks(db, classId, jobCode)).filter((t) => t.active);
}

/** 친구 확인을 부탁할 수 있는 우리 반 친구(이름만). 아직 첫 로그인을 안 한 친구도 고를 수 있고, 그때는 선생님이 대신 확인할 수 있다 */
export async function classmates(db: Db, studentId: string, classId: string) {
  return db.select({ id: students.id, name: students.displayName }).from(students)
    .where(and(eq(students.classId, classId), ne(students.id, studentId), eq(students.accountStatus, "active"), eq(students.tester, false))).orderBy(asc(students.studentNumber));
}

export async function mySubmissions(db: Db, studentId: string, limit = 10) {
  const friend = alias(students, "friend");
  return db.select({ id: taskSubmissions.id, taskKey: taskSubmissions.taskKey, title: basicJobTasks.title, summary: taskSubmissions.summary, status: taskSubmissions.status, day: taskSubmissions.day, feedback: taskSubmissions.feedback, submittedAt: taskSubmissions.submittedAt, friendName: friend.displayName, photoId: workPhotos.id })
    .from(taskSubmissions).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey)).leftJoin(workPhotos, eq(workPhotos.submissionId, taskSubmissions.id)).leftJoin(friend, eq(friend.id, taskSubmissions.verifierStudentId))
    .where(eq(taskSubmissions.studentId, studentId)).orderBy(desc(taskSubmissions.submittedAt)).limit(limit);
}

export async function submitTask(db: Db, studentId: string, input: { taskKey: string; summary: string; photo?: Uint8Array | null; friendId?: string }, today: string): Promise<Result> {
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const voyage = await classVoyage(db, student.classId, today);
  if (voyage.phase === "before") return { ok: false, message: "아직 출항 전이에요. 선생님이 항해를 시작하면 업무를 기록할 수 있어요." };
  if (voyage.phase === "finished") return { ok: false, message: "항해가 끝났어요." };
  // 테스트 계정은 주말·요일·하루 횟수에 걸리지 않고 몇 번이든 시험할 수 있다
  if (voyage.weekend && !student.tester) return { ok: false, message: "주말은 정박일이에요. 업무는 학교에 오는 날 기록해요." };
  const myTasks = await tasksForJob(db, student.jobCode, student.classId);
  const task = myTasks.find((t) => t.key === input.taskKey);
  if (!task) return { ok: false, message: "내 기본직업의 업무를 골라 주세요." };
  if (!student.tester && task.weekday && task.weekday !== weekday(today)) return { ok: false, message: `이 업무는 ${"일월화수목금토"[task.weekday]}요일에만 해요.` };
  const summary = input.summary.trim();
  if (summary.length < 5) return { ok: false, message: "한 일을 5글자 이상 적어 주세요." };
  if (summary.length > 300) return { ok: false, message: "300글자 안으로 적어 주세요." };
  const photo = input.photo ?? null;
  const photoCheck = photo ? checkPhoto(photo) : null;
  if (photoCheck && !photoCheck.ok) return photoCheck;
  // 친구와 함께하는 업무만 친구에게 확인을 부탁할 수 있다. 고르지 않으면 선생님이 확인한다
  const friendId = input.friendId || null;
  if (friendId) {
    if (task.proofMode !== "peer") return { ok: false, message: "이 업무는 선생님이 확인해요." };
    if (!(await classmates(db, studentId, student.classId)).some((f) => f.id === friendId)) return { ok: false, message: "함께한 친구를 다시 골라 주세요." };
  }
  if (task.pair && !friendId) return { ok: false, message: "두 명이 함께하는 업무예요. 함께한 친구를 골라 주세요." };
  // 같은 업무는 하루에 한 번. 어제 기록이 아직 확인 전이어도 오늘 한 일은 오늘 기록할 수 있다(매일 하는 업무). 돌려받은 기록은 다시 쓸 수 있다
  const doneToday = student.tester ? [] : await db.select({ taskKey: taskSubmissions.taskKey }).from(taskSubmissions)
    .where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.day, voyage.day), ne(taskSubmissions.status, "returned")));
  if (doneToday.some((d) => d.taskKey === task.key)) return { ok: false, message: "이 업무는 오늘 이미 기록했어요. 내일 다시 기록하거나 다른 업무를 골라 주세요." };
  // 하루 하나가 기본, 하나 더는 보너스. 돌려받은 기록은 세지 않아 다시 해도 보너스를 받을 수 있다
  if (doneToday.length >= DAILY.limit) return { ok: false, message: `기본업무는 하루에 ${DAILY.limit}번까지 기록해요.` };
  const first = myTasks.find((t) => t.required);
  if (!student.tester && first && first.key !== task.key && !doneToday.some((d) => d.taskKey === first.key)) return { ok: false, message: `‘${first.title}’를 먼저 기록해 주세요. 매일 하는 기본 업무예요.` };
  await db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const [saved] = await tx.insert(taskSubmissions).values({ studentId, taskKey: task.key, summary, verifierStudentId: friendId, day: voyage.day, week: voyage.week }).returning({ id: taskSubmissions.id });
    if (photo) await savePhoto(tx, studentId, { submissionId: saved.id }, photo);
  });
  return { ok: true };
}

async function requireFeature(db: Db, studentId: string, feature: "bank" | "wallet"): Promise<boolean> {
  return openFeatures(await unlockRows(db, studentId)).has(feature);
}

export async function saveMoney(db: Db, studentId: string, amount: number, today: string): Promise<Result<{ unlocked: string[] }>> {
  if (!(await requireFeature(db, studentId, "bank"))) return { ok: false, message: "아직 은행이 열리지 않았어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const check = checkSaving(amount, student.cash);
  if (!check.ok) return check;
  try {
    await db.transaction(async (tx) => {
      await applyMoney(tx as unknown as Db, { studentId, kind: "saving", cashDelta: -amount, savingsDelta: amount, memo: `${amount}꿈 저축` });
      const [after] = await tx.select({ savings: students.savings }).from(students).where(eq(students.id, studentId));
      await tx.update(studentProgress).set({
        firstSavingDone: true,
        savingGoalReached: sql`${studentProgress.savingGoalReached} or ${after.savings >= ECONOMY.myRoomSavingGoal}`,
        updatedAt: new Date(),
      }).where(eq(studentProgress.studentId, studentId));
    });
  } catch (error) {
    if (error instanceof MoneyError) return { ok: false, message: error.message };
    throw error;
  }
  const voyage = await classVoyage(db, student.classId, today);
  return { ok: true, unlocked: await syncUnlocks(db, studentId, voyage.day) };
}

export async function withdrawMoney(db: Db, studentId: string, amount: number): Promise<Result> {
  if (!(await requireFeature(db, studentId, "bank"))) return { ok: false, message: "아직 은행이 열리지 않았어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const check = checkWithdrawal(amount, student.savings);
  if (!check.ok) return check;
  try {
    await db.transaction(async (tx) => {
      await applyMoney(tx as unknown as Db, { studentId, kind: "withdrawal", cashDelta: amount, savingsDelta: -amount, memo: `${amount}꿈 찾기` });
    });
  } catch (error) {
    if (error instanceof MoneyError) return { ok: false, message: error.message };
    throw error;
  }
  return { ok: true };
}

export async function weekTasksConfirmed(db: Db, studentId: string, week: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(taskSubmissions)
    .where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.week, week), eq(taskSubmissions.status, "confirmed")));
  return row.n;
}

