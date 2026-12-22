// 직업별 업무: 목록·연결 규칙, 하루 하나와 보너스, 고정·요일·두 명 업무, 이어받기, 통계와 교체.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite, type Db } from "../lib/server/db/client.ts";
import { ensureCatalog, JOBS } from "../lib/server/db/catalog.ts";
import { basicJobTasks, classTaskChoices, taskSubmissions, transactions } from "../lib/server/db/schema.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { DAILY, passedTasks, rarelyPicked, TASK_LINKS, TASKS } from "../lib/odyssey/tasks.ts";
import { classVoyage } from "../lib/server/services/progress.ts";
import { chooseJob, finishOnboarding, getStudent, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import { bulkCreateStudents, createClassWithTeacher, reviewSubmission } from "../lib/server/services/teacher.ts";
import { passedToMe, swapTask, taskStats } from "../lib/server/services/tasks.ts";

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

async function setup(jobs: string[]) {
  const db: Db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, jobs.map((_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((x) => x.studentId);
  for (const [i, job] of jobs.entries()) { assert.ok((await chooseJob(db, ids[i], job)).ok); await finishOnboarding(db, ids[i]); }
  const teacher = { id: teacherId, classId };
  const write = (id: string, taskKey: string, n: number, friendId?: string) => submitTask(db, id, { taskKey, summary: "오늘 맡은 일을 했어요", friendId }, day(n));
  const decide = async (id: string, taskKey: string, n: number, decision: "confirm" | "return" = "confirm") => {
    const rows = await db.select().from(taskSubmissions).where(eq(taskSubmissions.studentId, id));
    const sub = rows.find((r) => r.taskKey === taskKey && r.day === n && r.status === "pending");
    assert.ok(sub);
    assert.ok((await reviewSubmission(db, teacher, sub.id, decision, "다시 해 보세요", day(n))).ok);
  };
  const passed = async (id: string, job: string, n: number) => passedToMe(db, { id, classId }, (await tasksForJob(db, job, classId)).map((t) => t.key), await classVoyage(db, classId, day(n)));
  return { db, classId, ids, write, decide, passed };
}

test("업무 목록: 직업마다 네 가지(사서는 다섯)와 쉬는 후보, 연결은 다른 직업끼리만, 비밀 업무는 잇지 않는다", () => {
  assert.equal(new Set(TASKS.map((t) => t.key)).size, TASKS.length);
  for (const job of JOBS) {
    const mine = TASKS.filter((t) => t.jobCode === job.code);
    assert.equal(mine.filter((t) => !t.reserve).length, job.code === "librarian" ? 5 : 4, job.title);
    assert.ok(mine.filter((t) => t.reserve).length >= 2, job.title);
  }
  assert.deepEqual(TASKS.filter((t) => t.required).map((t) => t.jobCode), ["environment", "librarian"]);
  const byKey = new Map(TASKS.map((t) => [t.key, t]));
  const pairs = Object.entries(TASK_LINKS).flatMap(([a, list]) => list.map((b) => [a, b]));
  assert.equal(pairs.length, 64);
  for (const [a, b] of pairs) { assert.ok(byKey.has(a) && byKey.has(b)); assert.notEqual(byKey.get(a)!.jobCode, byKey.get(b)!.jobCode); }
  for (const key of ["counselor_listen", "counselor_peace", "police_stop"]) assert.ok(!pairs.flat().includes(key), key);
});

test("이어받기 고르기: 하루 두 개까지, 이미 이어서 했으면 다시 권하지 않는다", () => {
  const active = ["designer_card", "designer_decorate", "designer_poster"];
  const done = [{ taskKey: "maker_repair", jobTitle: "제작자", at: 3 }, { taskKey: "counselor_mood", jobTitle: "상담사", at: 1 }, { taskKey: "reporter_interview", jobTitle: "기자", at: 2 }];
  assert.deepEqual(passedTasks(active, done, []).map((p) => [p.fromJob, p.taskKey]), [["상담사", "designer_card"], ["기자", "designer_decorate"]]);
  assert.deepEqual(passedTasks(active, done, [{ taskKey: "designer_card", at: 5 }]).map((p) => p.taskKey), ["designer_decorate"], "하나를 해도 셋째를 더 권하지 않음");
  assert.equal(passedTasks(active, done, [{ taskKey: "designer_card", at: 0 }]).length, 2, "친구가 끝내기 전에 한 것은 상관없음");
});

test("하루 하나가 기본, 다른 업무를 하나 더 확인받으면 30꿈을 한 번만 받는다", async () => {
  const { db, ids: [a], write, decide } = await setup(["analyst"]);
  const cash = async () => (await getStudent(db, a))!.cash;
  assert.ok((await write(a, "analyst_data", 1)).ok);
  await decide(a, "analyst_data", 1);
  assert.equal(await cash(), 0, "하나만 하면 보너스 없음");
  assert.ok((await write(a, "analyst_problem", 1)).ok);
  assert.equal(await cash(), 0, "확인받기 전에는 없음");
  assert.equal((await write(a, "analyst_saving", 1)).ok, false, "하루 두 번까지");
  await decide(a, "analyst_problem", 1, "return");
  assert.equal(await cash(), 0, "돌려받으면 없음");
  assert.ok((await write(a, "analyst_problem", 1)).ok, "돌려받은 업무는 다시 할 수 있음");
  await decide(a, "analyst_problem", 1);
  assert.equal(await cash(), DAILY.extraReward);
  assert.ok((await write(a, "analyst_data", 2)).ok);
  await decide(a, "analyst_data", 2);
  assert.equal(await cash(), DAILY.extraReward, "다음 날은 처음부터");
  assert.equal((await db.select().from(transactions).where(eq(transactions.kind, "extra_task"))).length, 1);
});

test("고정 업무가 먼저, 도서관 길잡이는 월요일에만, 공기 바꾸기는 둘이서", async () => {
  const { ids: [env, lib, friend], write } = await setup(["environment", "librarian", "reporter"]);
  assert.equal((await write(env, "environment_improve", 1)).ok, false, "1인1역 확인이 먼저");
  assert.ok((await write(env, "environment_recycle", 1)).ok);
  assert.equal((await write(env, "environment_air", 1)).ok, false, "혼자는 안 됨");
  assert.ok((await write(env, "environment_air", 1, friend)).ok);
  assert.ok((await write(lib, "librarian_reading", 1)).ok);
  assert.ok((await write(lib, "librarian_trip", 1)).ok, "월요일");
  assert.ok((await write(lib, "librarian_reading", 2)).ok);
  assert.equal((await write(lib, "librarian_trip", 2)).ok, false, "화요일에는 안 됨");
  assert.equal((await write(lib, "librarian_intro", 2)).ok, false, "쉬는 후보는 기록할 수 없음");
});

test("이어받기: 친구가 끝낸 일이 오늘과 다음 등교일까지 보이고, 돌려받은 일과 내 일은 빠진다", async () => {
  const { ids: [reporter, designer, other], write, decide, passed } = await setup(["reporter", "designer", "designer"]);
  assert.deepEqual(await passed(designer, "designer", 5), []);
  assert.ok((await write(reporter, "reporter_interview", 5)).ok);
  const [got] = await passed(designer, "designer", 5);
  assert.deepEqual(got, { taskKey: "designer_decorate", fromTask: "reporter_interview", fromJob: "기자", fromTitle: "친구 인터뷰" });
  assert.equal((await passed(designer, "designer", 8)).length, 1, "금요일 일은 월요일까지");
  assert.equal((await passed(designer, "designer", 9)).length, 0);
  assert.ok((await write(designer, "designer_decorate", 5)).ok);
  assert.equal((await passed(designer, "designer", 8)).length, 0, "이어서 했으면 끝");
  assert.equal((await passed(other, "designer", 5)).length, 1, "다른 친구에게는 그대로");
  await decide(reporter, "reporter_interview", 5, "return");
  assert.equal((await passed(other, "designer", 5)).length, 0);
});

test("거의 안 고른 업무: 두 주 내리 한 번 이하일 때만, 고정·요일·새 업무는 뺀다", () => {
  const t = { required: false, weekday: null, lastWeek: 1, weekBefore: 0, isNew: false }; const job = { lastWeek: 5, weekBefore: 4 };
  assert.ok(rarelyPicked(t, job));
  for (const over of [{ required: true }, { weekday: 1 }, { isNew: true }, { lastWeek: 2 }, { weekBefore: 2 }]) assert.equal(rarelyPicked({ ...t, ...over }, job), false);
  assert.equal(rarelyPicked(t, { lastWeek: 2, weekBefore: 4 }), false, "일을 거의 안 한 주로는 판단하지 않음");
});

test("통계와 교체: 우리 반에만 바뀌고, 다시 배포해도 남고, 지난 기록은 그대로", async () => {
  const { db, classId, ids: [a], write } = await setup(["reporter"]);
  const { classId: otherClass } = await createClassWithTeacher(db, { classCode: "604", className: "6학년 4반", teacherName: "담임", pin: "1357", startDate: START });
  for (const n of [1, 2, 3, 8, 9, 10]) assert.ok((await write(a, "reporter_interview", n)).ok);
  const reporter = async () => (await taskStats(db, classId, 3)).find((j) => j.code === "reporter")!;
  const before = await reporter();
  assert.deepEqual([before.workers, before.using.length, before.resting.length], [1, 4, 2]);
  assert.deepEqual(before.using.filter((t) => t.rare).map((t) => t.key), ["reporter_topic", "reporter_photo", "reporter_headline"]);
  assert.equal(before.using.find((t) => t.key === "reporter_interview")!.lastWeek, 3);
  assert.ok((await swapTask(db, classId, "reporter_interview", "reporter_news")).ok);
  assert.equal((await swapTask(db, classId, "reporter_interview", "reporter_news")).ok, false, "두 번 눌러도 한 번");
  assert.equal((await swapTask(db, classId, "reporter_topic", "designer_review")).ok, false, "다른 직업 업무는 안 됨");
  assert.equal((await swapTask(db, classId, "environment_recycle", "environment_sort")).ok, false, "고정 업무는 못 바꿈");
  await ensureCatalog(db);
  const keys = async (id: string) => (await tasksForJob(db, "reporter", id)).map((t) => t.key);
  assert.ok((await keys(classId)).includes("reporter_news") && !(await keys(classId)).includes("reporter_interview"));
  assert.ok((await keys(otherClass)).includes("reporter_interview"), "다른 반은 그대로");
  assert.equal((await write(a, "reporter_interview", 11)).ok, false);
  assert.ok((await write(a, "reporter_news", 11)).ok);
  assert.equal((await reporter()).using.find((t) => t.key === "reporter_news")!.rare, false, "새로 넣은 업무는 기다려 줌");
  assert.equal((await db.select().from(taskSubmissions).where(eq(taskSubmissions.taskKey, "reporter_interview"))).length, 6);
  assert.equal((await db.select().from(classTaskChoices)).length, 2);
});

test("목록에서 빠진 옛 업무는 지우지 않고 숨긴다", async () => {
  const db = await openPglite();
  await db.insert(basicJobTasks).values({ key: "old_task", jobCode: "banker", title: "옛 업무", description: "옛 업무", proofMode: "act" });
  await ensureCatalog(db);
  assert.equal((await db.select().from(basicJobTasks).where(eq(basicJobTasks.key, "old_task")))[0].status, "retired");
  assert.ok(!(await tasksForJob(db, "banker")).some((t) => t.key === "old_task"));
});
