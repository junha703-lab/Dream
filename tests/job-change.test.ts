// 5주차 새 직업 찾기와, 기록에서 세는 새 배지들.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { addDays } from "../lib/odyssey/calendar.ts";
import { openPglite } from "../lib/server/db/client.ts";
import { students, taskSubmissions, transactions, weeklyReflections } from "../lib/server/db/schema.ts";
import { bulkCreateStudents, changeStudentJob, createClassWithTeacher, notChangedJob, pendingSubmissions, reviewSubmission } from "../lib/server/services/teacher.ts";
import { changeMyJob, chooseJob, finishOnboarding, getStudent, jobChoices, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import { badgeStats, myBadges } from "../lib/server/services/growth.ts";
import { applyMoney } from "../lib/server/services/money.ts";

const START = "2026-12-21";
const day = (n: number) => addDays(START, n - 1);
async function setup(names: string[]) {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, names.map((name, i) => ({ name, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((s) => s.studentId);
  for (const id of ids) { assert.ok((await chooseJob(db, id, "reporter")).ok || (await chooseJob(db, id, "designer")).ok); await finishOnboarding(db, id); }
  return { db, classId, teacher: { id: teacherId, classId, startDate: START }, ids };
}

test("새 직업 찾기: 5주차에만, 한 번만, 다른 직업으로. 바꾸면 배지를 받고 기록은 남는다", async () => {
  const { db, classId, teacher, ids: [a, b] } = await setup(["가가", "나나"]);
  const [task] = await tasksForJob(db, "reporter");
  assert.ok((await submitTask(db, a, { taskKey: task.key, summary: "학급 소식을 썼어요" }, day(26))).ok);
  assert.equal((await changeMyJob(db, a, "banker", day(28))).ok, false, "4주차 일요일");
  assert.equal(day(29), "2027-01-18");
  assert.equal((await changeMyJob(db, a, "reporter", day(29))).ok, false, "지금 직업과 같음");
  assert.equal((await changeMyJob(db, a, "없는직업", day(29))).ok, false);
  assert.deepEqual(await myBadges(db, a), [], "실패하면 기회와 배지가 그대로");
  assert.ok((await changeMyJob(db, a, "banker", day(29))).ok, "5주차 월요일");
  assert.equal((await getStudent(db, a))?.jobCode, "banker");
  assert.deepEqual(await myBadges(db, a), [{ key: "new_job", day: 29 }]);
  assert.equal((await changeMyJob(db, a, "hr", day(30))).ok, false, "한 번만");
  assert.deepEqual(await notChangedJob(db, classId), ["나나"]);
  // 예전 직업에서 낸 업무도 확인받을 수 있다
  const [sub] = await pendingSubmissions(db, classId);
  assert.ok((await reviewSubmission(db, teacher, sub.id, "confirm", "", day(29))).ok);
  assert.equal((await changeMyJob(db, b, "hr", day(36))).ok, false, "6주차에는 닫힘");
  assert.ok((await changeStudentJob(db, classId, b, "hr", 36)).ok);
  assert.ok((await myBadges(db, b)).some((x) => x.key === "new_job"), "선생님이 바꿔 줘도 배지");
});

test("새 직업 찾기: 자리가 찬 직업으로는 바꿀 수 없고, 동시에 눌러도 정원을 넘지 않는다", async () => {
  const { db, classId, ids } = await setup(["가가", "나나", "다다", "라라"]);
  const { capacity } = (await jobChoices(db, classId)).find((j) => j.code === "banker")!;
  assert.ok(capacity < ids.length);
  const results = await Promise.all(ids.map((id) => changeMyJob(db, id, "banker", day(29))));
  assert.equal(results.filter((r) => r.ok).length, capacity);
  assert.equal((await db.select().from(students).where(eq(students.jobCode, "banker"))).length, capacity);
  assert.equal((await notChangedJob(db, classId)).length, ids.length - capacity, "못 바꾼 학생은 기회가 남음");
});

test("기록에서 세는 배지 값: 출석·저축한 주·이자·세금·생각·친구 확인·다시 도전·두 번째 직업", async () => {
  const { db, ids: [a, b] } = await setup(["가가", "나나"]);
  const [t1, t2] = await tasksForJob(db, "reporter"); const [k1] = await tasksForJob(db, "banker");
  const money = (kind: "attendance" | "interest" | "rent" | "saving", cashDelta: number, savingsDelta = 0) => db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: a, kind, cashDelta, savingsDelta, memo: "" }));
  await money("attendance", 500); await money("attendance", 50); await money("attendance", -50);
  await money("interest", 0, 5); await money("rent", -100); await money("saving", -100, 100); await money("saving", -100, 100);
  const [first] = await db.select().from(transactions).where(eq(transactions.kind, "saving"));
  await db.update(transactions).set({ createdAt: new Date(Date.now() - 14 * 86400000) }).where(eq(transactions.id, first.id));
  await db.insert(weeklyReflections).values([{ studentId: a, week: 1, body: "하나" }, { studentId: a, week: 2, body: "둘" }]);
  const row = (studentId: string, taskKey: string, status: string, n: number, over = {}) => ({ studentId, taskKey, summary: "했어요", status, day: n, week: 1, submittedAt: new Date(2027, 0, n), ...over });
  await db.insert(taskSubmissions).values([
    row(a, t1.key, "returned", 1), row(a, t1.key, "confirmed", 2), row(a, t2.key, "confirmed", 3), row(a, t2.key, "returned", 4), row(a, k1.key, "confirmed", 5),
    row(b, t1.key, "confirmed", 1, { verifierStudentId: a, reviewerId: a }), row(b, t1.key, "pending", 2, { verifierStudentId: a }),
  ]);
  const s = await badgeStats(db, a);
  assert.deepEqual([s.attendedDays, s.savingWeeks, s.interestTimes, s.rentTimes, s.reflectionWeeks, s.friendReviews, s.retriedTasks, s.secondJobTasks], [1, 2, 1, 1, 2, 1, 1, 1]);
  const other = await badgeStats(db, b);
  assert.deepEqual([other.attendedDays, other.savingWeeks, other.friendReviews, other.retriedTasks, other.secondJobTasks, other.grownCompetencies], [0, 0, 0, 0, 0, 0], "다른 학생 기록은 섞이지 않음");
});

test("한 직업은 2명까지: 첫날 동시에 골라도, 선생님이 바꿔 줘도 넘지 않는다", async () => {
  const db = await openPglite();
  const { classId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, Array.from({ length: 13 }, (_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((x) => x.studentId);
  const choices = await jobChoices(db, classId);
  assert.ok(choices.every((c) => c.capacity === 2) && choices.length * 2 >= ids.length);
  const results = await Promise.all(ids.map((id) => chooseJob(db, id, "police")));
  assert.equal(results.filter((x) => x.ok).length, 2);
  const inside = ids.filter((_, i) => results[i].ok), outside = ids.filter((_, i) => !results[i].ok);
  assert.equal((await changeStudentJob(db, classId, outside[0], "police")).ok, false, "선생님도 2명을 넘길 수 없음");
  assert.ok((await changeStudentJob(db, classId, inside[0], "police")).ok, "이미 그 직업이면 그대로");
  assert.ok((await changeStudentJob(db, classId, inside[0], "banker")).ok);
  assert.ok((await changeStudentJob(db, classId, outside[0], "police")).ok, "자리가 나면 가능");
});
