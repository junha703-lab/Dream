// 5단계: 친구 확인, 이번 주 생각, 주급 조정, 공고 템플릿, 항해 일지·수료 카드, 교사 리포트.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { WEEKLY_QUESTIONS, careSignals, checkReflection, checkSalary, weeklyQuestion } from "../lib/odyssey/journey.ts";
import { PROGRAM_WEEKS } from "../lib/odyssey/config.ts";
import { addDays, voyageDay } from "../lib/odyssey/calendar.ts";
import { openPglite } from "../lib/server/db/client.ts";
import { students, transactions } from "../lib/server/db/schema.ts";
import { bulkCreateStudents, createClassWithTeacher, pendingSubmissions, reviewSubmission, setStudentStatus, settle } from "../lib/server/services/teacher.ts";
import { chooseJob, classmates, finishOnboarding, getStudent, mySubmissions, submitTask } from "../lib/server/services/student.ts";
import { classPostings, createPosting } from "../lib/server/services/life.ts";
import {
  classReflections, classReport, classSalaries, completionCards, deleteTemplate, myReflections, openFromTemplate, peerQueue, postingTemplateList, recentFriendReviews,
  reviewAsFriend, savePostingAsTemplate, saveReflection, saveTemplate, setSalaries, voyageLog,
} from "../lib/server/services/journey.ts";

test("이번 주 생각·주급·살펴볼 점 규칙", () => {
  assert.equal(WEEKLY_QUESTIONS.length, PROGRAM_WEEKS);
  assert.equal(weeklyQuestion(99), WEEKLY_QUESTIONS[PROGRAM_WEEKS - 1]);
  assert.ok(checkReflection("인터뷰가 재미있었다", "sailing").ok);
  for (const [body, phase] of [["짧다", "sailing"], ["가".repeat(201), "sailing"], ["충분히 긴 생각", "before"], ["충분히 긴 생각", "finished"]] as const) assert.equal(checkReflection(body, phase).ok, false);
  assert.ok(checkSalary(500).ok && checkSalary(2000).ok);
  for (const n of [400, 2100, 850, NaN, 1000.5]) assert.equal(checkSalary(n).ok, false);
  const base = { phase: "sailing" as const, day: 17, firstLogin: false, hasJob: true, tasksThisWeek: 0, postings: 0, saved: false };
  assert.deepEqual(careSignals(base), ["이번 주 업무 없음", "저축 경험 전", "공고 경험 전"]);
  assert.deepEqual(careSignals({ ...base, day: 1 }), [], "주 초에는 재촉하지 않음");
  assert.deepEqual(careSignals({ ...base, firstLogin: true }), ["첫 로그인 전"]);
  assert.deepEqual(careSignals({ ...base, phase: "finished" }), []);
});

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

async function setup(jobs: string[]) {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const teacher = { id: teacherId, classId, startDate: START };
  const created = await bulkCreateStudents(db, classId, jobs.map((_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((s) => s.studentId);
  for (const [i, id] of ids.entries()) { assert.ok((await chooseJob(db, id, jobs[i])).ok); await finishOnboarding(db, id); }
  return { db, teacher, classId, ids };
}

test("친구 확인: 부탁받은 친구만, 한 번만 확인하고 첫 월급까지 이어진다", async () => {
  const { db, classId, teacher, ids: [a, b, c] } = await setup(["reporter", "designer", "banker"]);
  assert.deepEqual((await classmates(db, a, classId)).map((f) => f.name), ["학생2", "학생3"]);
  const ask = (friendId: string, summary = "급식에 대해 인터뷰했어요", on = 1) => submitTask(db, a, { taskKey: "reporter_interview", summary, friendId }, day(on));
  assert.equal((await ask(a)).ok, false, "나 자신에게는 부탁할 수 없음");
  assert.equal((await ask("없는친구")).ok, false);
  const other = await createClassWithTeacher(db, { classCode: "604", className: "6학년 4반", teacherName: "담임", pin: "1357", startDate: START });
  const made = await bulkCreateStudents(db, other.classId, [{ name: "옆반", number: 1 }]);
  assert.ok(made.ok);
  assert.equal((await ask(made.issued[0].studentId)).ok, false, "다른 반 친구는 안 됨");
  assert.ok((await ask(b)).ok);

  const [req] = await peerQueue(db, b);
  assert.deepEqual([req.name, req.title], ["학생1", "친구 인터뷰"]);
  assert.equal((await peerQueue(db, c)).length, 0);
  assert.equal((await reviewAsFriend(db, c, req.id, "confirm", "", day(1))).ok, false, "부탁받지 않은 친구는 확인 못 함");
  assert.equal((await reviewAsFriend(db, a, req.id, "confirm", "", day(1))).ok, false, "본인도 확인 못 함");
  assert.equal((await reviewAsFriend(db, b, req.id, "return", "", day(1))).ok, false, "돌려보낼 때는 까닭이 필요");
  assert.equal((await pendingSubmissions(db, classId))[0].friendName, "학생2");
  assert.equal((await mySubmissions(db, a))[0].friendName, "학생2");
  assert.ok((await reviewAsFriend(db, b, req.id, "confirm", "", day(1))).ok);
  assert.equal((await reviewAsFriend(db, b, req.id, "confirm", "", day(1))).ok, false, "두 번 확인해도 한 번만");
  assert.equal((await getStudent(db, a))?.cash, 0, "첫 확인에는 돈 없음(주급날에 주급)");
  assert.deepEqual((await recentFriendReviews(db, classId)).map((r) => [r.name, r.friendName, r.status]), [["학생1", "학생2", "confirmed"]]);

  // 친구가 오래 확인하지 않으면 선생님이 대신 확인한다
  assert.equal((await ask(c, "친구에게 또 물었어요")).ok, false, "같은 업무는 하루에 한 번");
  assert.ok((await ask(c, "친구에게 또 물었어요", 2)).ok);
  const [left] = await pendingSubmissions(db, classId);
  assert.ok((await reviewSubmission(db, teacher, left.id, "confirm", "", day(1))).ok);
  assert.equal((await peerQueue(db, c)).length, 0);
  assert.equal((await recentFriendReviews(db, classId)).length, 1, "선생님이 확인한 것은 친구 확인 기록이 아님");
  // 친구와 함께하는 업무가 아니면 부탁할 수 없고, 사용을 멈춘 친구도 안 됨
  assert.equal((await submitTask(db, b, { taskKey: "designer_poster", summary: "포스터를 만들었어요", friendId: a }, day(2))).ok, false);
  await setStudentStatus(db, classId, c, "disabled");
  assert.equal((await ask(c)).ok, false);
});

test("직업별 주급: 우리 반만, 다음 정산부터", async () => {
  const { db, classId, teacher, ids: [a, b] } = await setup(["reporter", "designer"]);
  assert.equal((await setSalaries(db, classId, { reporter: 1000, designer: 99999 })).ok, false);
  assert.equal((await classSalaries(db, classId)).find((j) => j.code === "reporter")?.salary, 1000, "하나라도 틀리면 아무것도 바꾸지 않음");
  assert.ok((await setSalaries(db, classId, { reporter: 1000 })).ok);
  assert.ok((await setSalaries(db, classId, { reporter: 1200 })).ok);
  assert.equal((await getStudent(db, a))?.salary, 1200);
  assert.equal((await getStudent(db, b))?.salary, 1000);
  const other = await createClassWithTeacher(db, { classCode: "604", className: "6학년 4반", teacherName: "담임", pin: "1357" });
  assert.equal((await classSalaries(db, other.classId)).find((j) => j.code === "reporter")?.salary, 1000);
  assert.ok((await submitTask(db, a, { taskKey: "reporter_interview", summary: "인터뷰를 했어요" }, day(9))).ok);
  const [sub] = await pendingSubmissions(db, classId);
  await reviewSubmission(db, teacher, sub.id, "confirm", "", day(9));
  assert.ok((await settle(db, teacher, 2, day(12))).ok);
  const rows = await db.select().from(transactions).where(eq(transactions.studentId, a));
  assert.deepEqual(rows.filter((r) => r.kind === "salary").map((r) => r.cashDelta), [1200]);
  assert.equal(rows.find((r) => r.kind === "first_salary"), undefined, "첫 월급 없음");
});

test("공고 템플릿: 저장·덮어쓰기·열기·지우기, 다른 반 것은 못 씀", async () => {
  const { db, classId, teacher } = await setup(["reporter"]);
  const input = { title: "응원 도구 만들기", description: "응원 도구를 함께 만들어요", reward: 150, capacity: 2, worldKey: "make", competencies: { creative_thinking: 1 }, icon: "📣" };
  assert.ok((await createPosting(db, teacher, input, day(8))).ok);
  const [posting] = await classPostings(db, classId, day(8));
  assert.ok((await savePostingAsTemplate(db, classId, posting.id)).ok);
  assert.ok((await saveTemplate(db, classId, { ...input, reward: 250 })).ok);
  assert.equal((await saveTemplate(db, classId, { ...input, worldKey: "" })).ok, false);
  const list = await postingTemplateList(db, classId);
  assert.deepEqual(list.map((t) => [t.title, t.reward, t.icon]), [["응원 도구 만들기", 250, "📣"]]);
  const other = await createClassWithTeacher(db, { classCode: "604", className: "6학년 4반", teacherName: "담임", pin: "1357" });
  assert.equal((await openFromTemplate(db, { id: other.teacherId, classId: other.classId }, list[0].id, day(8))).ok, false);
  assert.equal((await deleteTemplate(db, other.classId, list[0].id)).ok, false);
  assert.equal((await savePostingAsTemplate(db, other.classId, posting.id)).ok, false);
  assert.ok((await openFromTemplate(db, teacher, list[0].id, day(8))).ok);
  assert.deepEqual((await classPostings(db, classId, day(8))).map((p) => p.reward).sort(), [150, 250]);
  assert.ok((await deleteTemplate(db, classId, list[0].id)).ok);
  assert.equal((await classPostings(db, classId, day(8))).length, 2, "템플릿을 지워도 연 공고는 그대로");
});

test("이번 주 생각 → 항해 일지·수료 카드·리포트", async () => {
  const { db, classId, teacher, ids: [a, b] } = await setup(["reporter", "designer"]);
  assert.equal((await saveReflection(db, a, "아직 출항 전인데요", addDays(START, -1))).ok, false);
  assert.ok((await saveReflection(db, a, "인터뷰할 때 시간이 빨리 갔다", day(3))).ok);
  assert.ok((await saveReflection(db, a, "  인터뷰가 제일 재미있었다  ", day(4))).ok);
  assert.deepEqual(await myReflections(db, a), [{ week: 1, body: "인터뷰가 제일 재미있었다" }]);
  assert.equal((await myReflections(db, b)).length, 0);
  assert.equal((await classReflections(db, classId, 1)).length, 1);

  for (const d of [1, 2]) {
    assert.ok((await submitTask(db, a, { taskKey: "reporter_interview", summary: "인터뷰를 했어요" }, day(d))).ok);
    const [sub] = await pendingSubmissions(db, classId);
    await reviewSubmission(db, teacher, sub.id, "confirm", "", day(d));
  }
  let [card] = await completionCards(db, classId, a);
  assert.equal(card.sentence, null, "다른 주의 생각은 카드에 싣지 않음");
  assert.ok((await saveReflection(db, a, "나는 듣는 힘을 찾았다", day(45))).ok);
  [card] = await completionCards(db, classId, a);
  assert.deepEqual([card.name, card.tasks, card.worlds, card.sentence, card.endDate], ["학생1", 2, 1, "나는 듣는 힘을 찾았다", day(47)]);
  assert.ok(card.strengths.length >= 1);
  assert.equal("cash" in card || "savings" in card, false, "카드에는 금액이 없음");

  const log = await voyageLog(db, a);
  assert.deepEqual([log.tasks, log.earned, log.bestSavings], [[{ title: "친구 인터뷰", times: 2 }], 0, 0]);
  assert.equal((await voyageLog(db, b)).tasks.length, 0);

  // 첫 로그인을 마친 것으로 두고 본다
  await db.update(students).set({ firstLogin: false }).where(eq(students.classId, classId));
  const report = await classReport(db, classId, voyageDay(START, day(3)));
  assert.deepEqual(report.rows.map((r) => [r.name, r.tasksThisWeek, r.tasks, r.thoughts, r.care]), [["학생1", 2, 2, 2, []], ["학생2", 0, 0, 0, ["이번 주 업무 없음"]]]);
  assert.ok((report.open.wallet ?? 0) >= 1);
  await setStudentStatus(db, classId, b, "disabled");
  assert.deepEqual((await completionCards(db, classId)).map((c) => c.name), ["학생1"], "사용을 멈춘 학생은 일괄 인쇄에서 뺌");
});
