// 교사가 하는 일. 모든 함수는 교사의 학급(classId) 안에서만 동작한다.
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/client.ts";
import { basicJobTasks, classJobSalaries, classrooms, competencyEvents, credentials, featureUnlocks, jobs, sessions, shopItems, shopOrders, studentBadges, studentProgress, students, taskSubmissions, teacherFlags, teachers, weeklySettlements, workPhotos } from "../db/schema.ts";
import { firstPin, hashPin } from "../pin.ts";
import { endAllSessions } from "./auth.ts";
import { applyMoney, refillTester } from "./money.ts";
import { classVoyage, syncUnlocks } from "./progress.ts";
import { jobChoices, weekTasksConfirmed, type Result } from "./student.ts";
import { rentByStudent } from "./life.ts";
import { endTimeouts } from "./conduct.ts";
import { rentKey, rentPaidStudents, SETTLED } from "./bills.ts";
import { refreshGoal } from "./world.ts";
import { DAILY } from "../../odyssey/tasks.ts";
import { dayLabel, isMonday, weekDates } from "../../odyssey/calendar.ts";
import { ECONOMY, JOB_CHANGE_WEEK, PROGRAM_WEEKS, TESTER, isFeatureKey } from "../../odyssey/config.ts";
import { settleWeek } from "../../odyssey/economy.ts";
import { FLAG_GROUPS, groupFlags } from "../../odyssey/flags.ts";

export async function getTeacher(db: Db, teacherId: string) {
  const [row] = await db.select({ id: teachers.id, name: teachers.displayName, status: teachers.accountStatus, classId: classrooms.id, classCode: classrooms.classCode, className: classrooms.name, startDate: classrooms.startDate })
    .from(teachers).innerJoin(classrooms, eq(classrooms.id, teachers.classId)).where(eq(teachers.id, teacherId));
  return row ?? null;
}
export type TeacherRow = NonNullable<Awaited<ReturnType<typeof getTeacher>>>;

export async function createClassWithTeacher(db: Db, input: { classCode: string; className: string; teacherName: string; pin: string; startDate?: string | null }) {
  const pinHash = await hashPin(input.pin);
  return db.transaction(async (tx) => {
    const [cls] = await tx.insert(classrooms).values({ classCode: input.classCode, name: input.className, startDate: input.startDate ?? null }).returning();
    const [teacher] = await tx.insert(teachers).values({ classId: cls.id, displayName: input.teacherName }).returning();
    await tx.insert(credentials).values({ userId: teacher.id, role: "teacher", pinHash, temporary: false });
    return { classId: cls.id, teacherId: teacher.id };
  });
}

export async function setStartDate(db: Db, classId: string, startDate: string | null): Promise<Result> {
  if (startDate && (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !isMonday(startDate))) return { ok: false, message: "항해 시작일은 월요일로 정해 주세요." };
  await db.update(classrooms).set({ startDate }).where(eq(classrooms.id, classId));
  return { ok: true };
}

export async function setClassName(db: Db, classId: string, name: string): Promise<Result> {
  if (name.trim().length < 2) return { ok: false, message: "학급 이름을 2글자 이상 적어 주세요." };
  await db.update(classrooms).set({ name: name.trim() }).where(eq(classrooms.id, classId));
  return { ok: true };
}

async function ownStudent(db: Db, classId: string, studentId: string): Promise<boolean> {
  const [row] = await db.select({ id: students.id }).from(students).where(and(eq(students.id, studentId), eq(students.classId, classId)));
  return Boolean(row);
}

export async function insertStudent(tx: Db, classId: string, name: string, number: number, pin: string): Promise<string> {
  const [student] = await tx.insert(students).values({ classId, displayName: name, studentNumber: number }).returning({ id: students.id });
  await tx.insert(studentProgress).values({ studentId: student.id });
  await tx.insert(credentials).values({ userId: student.id, role: "student", pinHash: await hashPin(pin), temporary: true });
  return student.id;
}

export type IssuedPin = { studentId: string; name: string; number: number; pin: string };

/** 명단으로 여러 명을 만든다. 임시 PIN은 이 응답에서만 볼 수 있다. */
export async function bulkCreateStudents(db: Db, classId: string, roster: { name: string; number: number }[]): Promise<Result<{ issued: IssuedPin[]; skipped: { name: string; number: number; reason: string }[] }>> {
  if (!roster.length) return { ok: false, message: "학생 명단을 입력해 주세요." };
  if (roster.length > 40) return { ok: false, message: "한 번에 40명까지 만들 수 있어요." };
  const existing = await db.select({ number: students.studentNumber }).from(students).where(eq(students.classId, classId));
  const usedNumbers = new Set(existing.map((s) => s.number));
  const [room] = await db.select({ code: classrooms.classCode }).from(classrooms).where(eq(classrooms.id, classId));
  const issued: IssuedPin[] = []; const skipped: { name: string; number: number; reason: string }[] = [];
  for (const row of roster) {
    const name = row.name.trim();
    if (name.length < 2 || name.length > 20 || !Number.isInteger(row.number) || row.number < 1 || row.number > 99) { skipped.push({ ...row, reason: "이름 또는 번호 확인" }); continue; }
    if (usedNumbers.has(row.number)) { skipped.push({ ...row, reason: "같은 번호가 이미 있음" }); continue; }
    const pin = firstPin(room?.code ?? "", row.number);
    const studentId = await db.transaction((tx) => insertStudent(tx as unknown as Db, classId, name, row.number, pin));
    usedNumbers.add(row.number);
    issued.push({ studentId, name, number: row.number, pin });
  }
  return { ok: true, issued, skipped };
}

export async function resetStudentPin(db: Db, classId: string, studentId: string): Promise<Result<{ issued: IssuedPin }>> {
  if (!(await ownStudent(db, classId, studentId))) return { ok: false, message: "우리 반 학생이 아니에요." };
  const [who] = await db.select({ number: students.studentNumber, code: classrooms.classCode }).from(students).innerJoin(classrooms, eq(classrooms.id, students.classId)).where(eq(students.id, studentId));
  const pin = firstPin(who?.code ?? "", who?.number ?? 0);
  const pinHash = await hashPin(pin);
  const [student] = await db.transaction(async (tx) => {
    await tx.update(credentials).set({ pinHash, temporary: true, failedAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(credentials.userId, studentId));
    return tx.update(students).set({ firstLogin: true, updatedAt: new Date() }).where(eq(students.id, studentId)).returning({ name: students.displayName, number: students.studentNumber });
  });
  await endAllSessions(db, studentId);
  return { ok: true, issued: { studentId, name: student.name, number: student.number, pin } };
}

export async function setStudentStatus(db: Db, classId: string, studentId: string, status: "active" | "disabled"): Promise<Result> {
  if (!(await ownStudent(db, classId, studentId))) return { ok: false, message: "우리 반 학생이 아니에요." };
  await db.update(students).set({ accountStatus: status, updatedAt: new Date() }).where(eq(students.id, studentId));
  if (status === "disabled") {
    await endAllSessions(db, studentId);
    await refreshGoal(db, classId); // 남은 학생이 모두 참여했다면 공동체 목표가 이뤄진다
  }
  else await db.update(credentials).set({ failedAttempts: 0, lockedUntil: null }).where(eq(credentials.userId, studentId));
  return { ok: true };
}

/**
 * 학생 계정을 완전히 지운다(되돌릴 수 없음). 시험용 계정이나 잘못 만든 계정에만 쓴다. 전학·결석은 사용 중지로 둔다.
 * 이름을 똑같이 적어야 지운다. 업무·돈·배지·자리 신청 같은 기록은 DB 연결(cascade)로 함께 지워지고, 앉은 자리는 비며, 아직 받지 않은 상점 물건은 진열대로 돌아간다.
 */
export async function deleteStudent(db: Db, classId: string, studentId: string, typedName: string): Promise<Result<{ name: string }>> {
  const result = await db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const [student] = await tx.select({ name: students.displayName, tester: students.tester }).from(students).where(and(eq(students.id, studentId), eq(students.classId, classId))).for("update");
    if (!student) return { ok: false, message: "우리 반 학생이 아니에요." } as const;
    if (typedName.trim() !== student.name) return { ok: false, message: "이름이 달라서 지우지 않았어요. 학생 이름을 똑같이 적어 주세요." } as const;
    const waiting = await tx.select({ itemId: shopOrders.itemId, n: count() }).from(shopOrders)
      .where(and(eq(shopOrders.studentId, studentId), eq(shopOrders.status, "waiting"))).groupBy(shopOrders.itemId);
    if (!student.tester) for (const w of waiting) await tx.update(shopItems).set({ stock: sql`${shopItems.stock} + ${w.n}`, updatedAt: new Date() }).where(eq(shopItems.id, w.itemId));
    // 로그인 정보는 학생 표와 연결돼 있지 않아 직접 지운다
    await tx.delete(sessions).where(eq(sessions.userId, studentId));
    await tx.delete(credentials).where(eq(credentials.userId, studentId));
    await tx.delete(students).where(eq(students.id, studentId));
    return { ok: true, name: student.name } as const;
  });
  if (result.ok) await refreshGoal(db, classId); // 남은 학생이 모두 참여했다면 공동체 목표가 이뤄진다
  return result;
}

/** 예외용: 기능 강제 해금 / 다시 잠금. 다시 잠근 기능은 자동 규칙이 열지 않는다. */
export async function setFeature(db: Db, classId: string, studentId: string, feature: string, open: boolean): Promise<Result> {
  if (!isFeatureKey(feature)) return { ok: false, message: "기능 이름을 확인해 주세요." };
  if (!(await ownStudent(db, classId, studentId))) return { ok: false, message: "우리 반 학생이 아니에요." };
  await db.insert(featureUnlocks).values({ studentId, featureKey: feature, unlockReason: "선생님 해금", teacherLocked: !open })
    .onConflictDoUpdate({ target: [featureUnlocks.studentId, featureUnlocks.featureKey], set: { teacherLocked: !open, ...(open ? { unlockReason: "선생님 해금", seenAt: null } : {}) } });
  return { ok: true };
}

/** 테스트 계정으로 쓰기 / 그만 쓰기. 켜면 잠금이 모두 열리고 현금이 채워진다 */
export async function setTester(db: Db, classId: string, studentId: string, on: boolean, day: number): Promise<Result> {
  if (!(await ownStudent(db, classId, studentId))) return { ok: false, message: "우리 반 학생이 아니에요." };
  await db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    await tx.update(students).set({ tester: on, updatedAt: new Date() }).where(eq(students.id, studentId));
    if (on) await refillTester(tx, studentId);
    else await tx.delete(featureUnlocks).where(and(eq(featureUnlocks.studentId, studentId), eq(featureUnlocks.unlockReason, TESTER.reason)));
  });
  await syncUnlocks(db, studentId, day);
  await refreshGoal(db, classId);
  return { ok: true };
}

export async function setStageOverride(db: Db, classId: string, studentId: string, stage: number | null): Promise<Result> {
  if (stage !== null && (!Number.isInteger(stage) || stage < 1 || stage > 6)) return { ok: false, message: "성장단계는 1~6이에요." };
  if (!(await ownStudent(db, classId, studentId))) return { ok: false, message: "우리 반 학생이 아니에요." };
  await db.update(studentProgress).set({ stageOverride: stage, updatedAt: new Date() }).where(eq(studentProgress.studentId, studentId));
  return { ok: true };
}

/** 새 직업 찾기 주간: 아직 직업을 바꾸지 않은 학생 */
export async function notChangedJob(db: Db, classId: string): Promise<string[]> {
  const rows = await db.select({ name: students.displayName, key: studentBadges.badgeKey }).from(students)
    .leftJoin(studentBadges, and(eq(studentBadges.studentId, students.id), eq(studentBadges.badgeKey, "new_job")))
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false))).orderBy(asc(students.studentNumber));
  return rows.filter((r) => !r.key).map((r) => r.name);
}

export async function changeStudentJob(db: Db, classId: string, studentId: string, jobCode: string | null, day = 0): Promise<Result> {
  if (!(await ownStudent(db, classId, studentId))) return { ok: false, message: "우리 반 학생이 아니에요." };
  if (jobCode) { const [job] = await db.select().from(jobs).where(eq(jobs.code, jobCode)); if (!job) return { ok: false, message: "직업을 확인해 주세요." }; }
  const [before] = await db.select({ jobCode: students.jobCode }).from(students).where(eq(students.id, studentId));
  if (jobCode && before?.jobCode !== jobCode) {
    const choice = (await jobChoices(db, classId)).find((j) => j.code === jobCode);
    if (choice?.full) return { ok: false, message: `${choice.title} 자리가 다 찼어요(한 직업 ${choice.capacity}명까지). 먼저 그 직업의 학생을 다른 직업으로 바꿔 주세요.` };
  }
  // 새 직업 찾기 주부터는 선생님이 바꿔 준 학생도 '새로운 출발' 배지를 받는다
  if (jobCode && before?.jobCode && before.jobCode !== jobCode && day > (JOB_CHANGE_WEEK - 1) * 7) await db.insert(studentBadges).values({ studentId, badgeKey: "new_job", day }).onConflictDoNothing();
  // 직업을 비우면 다음 접속 때 직업 고르기(/welcome)부터 다시 한다
  await db.update(students).set({ jobCode, ...(jobCode ? {} : { onboarded: false }), updatedAt: new Date() }).where(eq(students.id, studentId));
  return { ok: true };
}

export async function roster(db: Db, classId: string) {
  const rows = await db.select({
    id: students.id, name: students.displayName, number: students.studentNumber, status: students.accountStatus, tester: students.tester, firstLogin: students.firstLogin,
    cash: students.cash, savings: students.savings, jobCode: students.jobCode, jobTitle: jobs.title,
    stage: studentProgress.growthStage, stageOverride: studentProgress.stageOverride, tasks: studentProgress.basicTasksConfirmed, postings: studentProgress.postingsCompleted,
    lockedUntil: credentials.lockedUntil,
  }).from(students)
    .leftJoin(jobs, eq(jobs.code, students.jobCode))
    .leftJoin(studentProgress, eq(studentProgress.studentId, students.id))
    .leftJoin(credentials, eq(credentials.userId, students.id))
    .where(eq(students.classId, classId)).orderBy(asc(students.studentNumber));
  const ids = rows.map((r) => r.id);
  const unlocks = ids.length ? await db.select({ studentId: featureUnlocks.studentId, featureKey: featureUnlocks.featureKey, teacherLocked: featureUnlocks.teacherLocked }).from(featureUnlocks).where(inArray(featureUnlocks.studentId, ids)) : [];
  const now = new Date();
  return rows.map((r) => ({
    ...r,
    securityWait: Boolean(r.lockedUntil && r.lockedUntil > now),
    stageShown: r.stageOverride ?? r.stage ?? 1,
    open: unlocks.filter((u) => u.studentId === r.id && !u.teacherLocked).map((u) => u.featureKey),
    teacherLocked: unlocks.filter((u) => u.studentId === r.id && u.teacherLocked).map((u) => u.featureKey),
  }));
}
export type RosterRow = Awaited<ReturnType<typeof roster>>[number];

/** 확인을 기다리는 업무. 친구에게 부탁한 업무도 선생님이 대신 확인할 수 있다 */
export async function pendingSubmissions(db: Db, classId: string) {
  const friend = alias(students, "friend");
  return db.select({ id: taskSubmissions.id, studentName: students.displayName, studentNumber: students.studentNumber, title: basicJobTasks.title, proofMode: basicJobTasks.proofMode, summary: taskSubmissions.summary, evidenceUrl: taskSubmissions.evidenceUrl, photoId: workPhotos.id, day: taskSubmissions.day, submittedAt: taskSubmissions.submittedAt, friendName: friend.displayName })
    .from(taskSubmissions).leftJoin(workPhotos, eq(workPhotos.submissionId, taskSubmissions.id)).innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey))
    .leftJoin(friend, eq(friend.id, taskSubmissions.verifierStudentId))
    .where(and(eq(students.classId, classId), eq(taskSubmissions.status, "pending"))).orderBy(asc(taskSubmissions.submittedAt));
}

export async function reviewSubmission(db: Db, teacher: { id: string; classId: string }, submissionId: string, decision: "confirm" | "return", feedback: string, today: string): Promise<Result<{ firstSalary: boolean }>> {
  const [sub] = await db.select({ id: taskSubmissions.id, studentId: taskSubmissions.studentId, status: taskSubmissions.status, day: taskSubmissions.day, jobCode: basicJobTasks.jobCode, classId: students.classId })
    .from(taskSubmissions).innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey))
    .where(eq(taskSubmissions.id, submissionId));
  if (!sub || sub.classId !== teacher.classId) return { ok: false, message: "우리 반 제출이 아니에요." };
  return decideSubmission(db, sub, teacher.id, decision, feedback, (await classVoyage(db, teacher.classId, today)).day);
}

/** 기본업무 확인(선생님·친구 공통). 확인되면 진행도·역량이 쌓인다. 첫 확인이면 지갑이 열린다(돈은 주급날에). 확인할 자격은 부르는 쪽에서 먼저 살핀다 */
export async function decideSubmission(db: Db, sub: { id: string; studentId: string; status: string; day: number; jobCode: string }, reviewerId: string, decision: "confirm" | "return", feedback: string, day: number): Promise<Result<{ firstSalary: boolean }>> {
  const submissionId = sub.id;
  if (sub.status !== "pending") return { ok: false, message: "이미 처리한 제출이에요." };
  if (decision === "return" && feedback.trim().length < 2) return { ok: false, message: "돌려보내는 까닭을 짧게 적어 주세요." };
  let firstSalary = false;
  await db.transaction(async (tx) => {
    const updated = await tx.update(taskSubmissions).set({ status: decision === "confirm" ? "confirmed" : "returned", reviewedAt: new Date(), reviewerId, feedback: feedback.trim() || null })
      .where(and(eq(taskSubmissions.id, submissionId), eq(taskSubmissions.status, "pending"))).returning({ id: taskSubmissions.id });
    if (!updated.length || decision !== "confirm") return;
    const [progress] = await tx.update(studentProgress).set({ basicTasksConfirmed: sql`${studentProgress.basicTasksConfirmed} + 1`, updatedAt: new Date() })
      .where(eq(studentProgress.studentId, sub.studentId)).returning({ firstSalaryReceived: studentProgress.firstSalaryReceived });
    const [job] = await tx.select({ competencies: jobs.competencies }).from(jobs).where(eq(jobs.code, sub.jobCode));
    const events = Object.entries(job?.competencies ?? {}).map(([competencyKey, points]) => ({ studentId: sub.studentId, competencyKey, points, source: `task:${submissionId}` }));
    if (events.length) await tx.insert(competencyEvents).values(events);
    // 같은 날 다른 업무를 하나 더 확인받으면 보너스. 위에서 진행도 줄을 잠갔으니 동시에 확인해도 한 번만 준다
    const [sameDay] = await tx.select({ n: sql<number>`count(distinct ${taskSubmissions.taskKey})::int` }).from(taskSubmissions)
      .where(and(eq(taskSubmissions.studentId, sub.studentId), eq(taskSubmissions.day, sub.day), eq(taskSubmissions.status, "confirmed")));
    if (sameDay.n > DAILY.goal) await applyMoney(tx as unknown as Db, { studentId: sub.studentId, kind: "extra_task", cashDelta: DAILY.extraReward, memo: `${dayLabel(sub.day)} 업무 한 가지 더`, idempotencyKey: `extra:${sub.studentId}:${sub.day}` });
    // 첫 확인 표시(지갑이 열리는 조건). 돈은 주지 않고, 꿈은 출석과 주급날 주급으로만 들어온다
    if (!progress.firstSalaryReceived) {
      firstSalary = true;
      await tx.update(studentProgress).set({ firstSalaryReceived: true }).where(eq(studentProgress.studentId, sub.studentId));
    }
  });
  await syncUnlocks(db, sub.studentId, day);
  return { ok: true, firstSalary };
}

const FLAG_MESSAGE: Record<"no_task" | "rent_shortage" | "no_seat", (name: string, week: number) => string> = {
  no_task: (name, week) => `${name}: ${week}주차에 확인받은 기본업무가 없어 주급이 나가지 않았어요.`,
  rent_shortage: (name, week) => `${name}: ${week}주차 현금과 저축을 합쳐도 주거비가 모자라요.`,
  no_seat: (name, week) => `${name}: ${week}주차에 배정된 자리가 없어 주거비를 받지 않았어요. 자리를 정해 주세요.`,
};

/** 정산할 수 있는 주차: 그 주 주급날(마지막 등교일)이 되었고 아직 정산하지 않은 주. 1주차는 인턴 주간이라 정산하지 않는다 */
export async function settleableWeeks(db: Db, classId: string, startDate: string | null, today: string): Promise<number[]> {
  if (!startDate) return [];
  const done = new Set((await db.select({ week: weeklySettlements.week }).from(weeklySettlements).where(eq(weeklySettlements.classId, classId))).map((r) => r.week));
  const weeks: number[] = [];
  for (let week = ECONOMY.salaryStartsWeek; week <= PROGRAM_WEEKS; week += 1) if (weekDates(startDate, week).payday <= today && !done.has(week)) weeks.push(week);
  return weeks;
}

export async function settle(db: Db, teacher: { id: string; classId: string; startDate: string | null }, week: number, today: string): Promise<Result<{ paid: number; flagged: number }>> {
  const allowed = await settleableWeeks(db, teacher.classId, teacher.startDate, today);
  if (!allowed.includes(week)) return { ok: false, message: "정산할 수 있는 주가 아니에요. (그 주 주급날부터 한 번만 정산해요)" };
  let paid = 0; let flagged = 0;
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    await t.insert(weeklySettlements).values({ classId: teacher.classId, week, settledBy: teacher.id });
    // 정산하는 동안 학생이 저축하거나 미리 내도 금액이 어긋나지 않게 학생 줄을 먼저 잠근다
    await t.select({ id: students.id }).from(students).where(eq(students.classId, teacher.classId)).orderBy(asc(students.id)).for("update");
    const list = await t.select({ id: students.id, name: students.displayName, cash: students.cash, savings: students.savings, tester: students.tester, salary: sql<number>`coalesce(${classJobSalaries.salary}, ${jobs.salary}, ${ECONOMY.weeklySalary})::int` })
      .from(students).leftJoin(jobs, eq(jobs.code, students.jobCode))
      .leftJoin(classJobSalaries, and(eq(classJobSalaries.classId, students.classId), eq(classJobSalaries.jobCode, students.jobCode))).where(and(eq(students.classId, teacher.classId), eq(students.accountStatus, "active")));
    const { rents, usesSeats } = await rentByStudent(t, teacher.classId);
    const prepaid = await rentPaidStudents(t, week, list.map((s) => s.id));
    for (const s of list) {
      const tasks = await weekTasksConfirmed(t, s.id, week);
      const r = settleWeek({ week, cash: s.cash, savings: s.savings, tasksConfirmedThisWeek: tasks, rent: prepaid.has(s.id) ? 0 : rents.get(s.id) ?? 0, hasSeat: usesSeats ? rents.has(s.id) : undefined, salary: s.salary });
      if (r.salary) { await applyMoney(t, { studentId: s.id, kind: "salary", cashDelta: r.salary, memo: `${week}주차 주급`, idempotencyKey: `salary:${week}:${s.id}` }); paid += 1; }
      if (r.rent) await applyMoney(t, { studentId: s.id, kind: "rent", cashDelta: r.rentFromSavings - r.rent, savingsDelta: -r.rentFromSavings, memo: `${week}주차 주거비${SETTLED}`, idempotencyKey: rentKey(week, s.id) });
      if (r.interest) await applyMoney(t, { studentId: s.id, kind: "interest", savingsDelta: r.interest, memo: `${week}주차 저축 이자`, idempotencyKey: `interest:${week}:${s.id}` });
      if (r.interest) await t.update(studentProgress).set({ savingGoalReached: sql`${studentProgress.savingGoalReached} or ${r.savingsAfter >= ECONOMY.myRoomSavingGoal}` }).where(eq(studentProgress.studentId, s.id));
      for (const flag of s.tester ? [] : r.flags) {
        flagged += 1;
        await t.insert(teacherFlags).values({ classId: teacher.classId, studentId: s.id, kind: flag, sourceKey: `${flag}:${week}:${s.id}`,
          message: FLAG_MESSAGE[flag](s.name, week) }).onConflictDoNothing();
      }
    }
    // 자리 이동은 정산이 아니라 자리 바꾸는 날(3·5·7주차 월요일)에 한다. 선생님 옆자리 학생은 원래 자리로 돌아간다(오늘 옮긴 학생은 다음 주급날까지)
    await endTimeouts(t, teacher.classId, { settleDay: today });
  });
  return { ok: true, paid, flagged };
}

export async function openFlags(db: Db, classId: string) {
  return db.select().from(teacherFlags).where(and(eq(teacherFlags.classId, classId), isNull(teacherFlags.resolvedAt))).orderBy(desc(teacherFlags.createdAt));
}

/** 아직 확인하지 않은 학생 상황을 종류별(주거비·주급·자리·공동체 목표)로 묶어서 */
export async function openFlagGroups(db: Db, classId: string) {
  const rows = await db
    .select({ id: teacherFlags.id, kind: teacherFlags.kind, message: teacherFlags.message, sourceKey: teacherFlags.sourceKey, createdAt: teacherFlags.createdAt, studentName: students.displayName, studentNumber: students.studentNumber })
    .from(teacherFlags).leftJoin(students, eq(students.id, teacherFlags.studentId))
    .where(and(eq(teacherFlags.classId, classId), isNull(teacherFlags.resolvedAt)));
  return groupFlags(rows);
}

/** 한 종류를 한꺼번에 확인함으로(다른 반 기록은 건드리지 않는다) */
export async function resolveFlagsOfKind(db: Db, classId: string, kind: string): Promise<number> {
  const known = FLAG_GROUPS.map((g) => g.kind as string);
  const which = kind === "other" ? sql`${teacherFlags.kind} not in (${sql.join(known.map((k) => sql`${k}`), sql`, `)})` : eq(teacherFlags.kind, kind);
  const rows = await db.update(teacherFlags).set({ resolvedAt: new Date() }).where(and(eq(teacherFlags.classId, classId), isNull(teacherFlags.resolvedAt), which)).returning({ id: teacherFlags.id });
  return rows.length;
}

export async function resolveFlag(db: Db, classId: string, flagId: string): Promise<void> {
  await db.update(teacherFlags).set({ resolvedAt: new Date() }).where(and(eq(teacherFlags.id, flagId), eq(teacherFlags.classId, classId)));
}

export async function classCounts(db: Db, classId: string) {
  const [{ n: studentsCount }] = await db.select({ n: count() }).from(students).where(eq(students.classId, classId));
  const [{ n: waitingFirstLogin }] = await db.select({ n: count() }).from(students).where(and(eq(students.classId, classId), eq(students.firstLogin, true)));
  const [{ n: noJob }] = await db.select({ n: count() }).from(students).where(and(eq(students.classId, classId), isNull(students.jobCode)));
  return { students: studentsCount, waitingFirstLogin, noJob };
}
