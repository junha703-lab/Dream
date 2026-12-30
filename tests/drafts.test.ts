// 오늘의 공고: 직업마다 하나씩 뽑고, 선생님이 보낸 것만 학생에게 보인다
import assert from "node:assert/strict";
import test from "node:test";
import { openPglite } from "../lib/server/db/client.ts";
import { JOBS } from "../lib/server/db/catalog.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { checkPosting } from "../lib/odyssey/life.ts";
import { drawPostings, postingPool, TASKS } from "../lib/odyssey/tasks.ts";
import { bulkCreateStudents, createClassWithTeacher, setFeature } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding } from "../lib/server/services/student.ts";
import { applyPosting, classPostings, jobBoard, submitApplication } from "../lib/server/services/life.ts";
import { postingDrafts, sendPostings } from "../lib/server/services/drafts.ts";

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

test("뽑기 규칙: 쉬는 후보까지 섞고, 고정 업무와 창구 업무는 빼고, 요일 업무는 그날만, 안 낸 것부터", () => {
  const tue = postingPool(2);
  assert.ok(tue.some((t) => t.reserve) && tue.some((t) => !t.reserve));
  for (const key of ["environment_recycle", "librarian_reading", "bank_news", "bank_review", "librarian_trip"]) assert.ok(!tue.some((t) => t.key === key), key);
  assert.ok(postingPool(1).some((t) => t.key === "librarian_trip"));
  for (const t of TASKS) assert.ok(checkPosting({ title: t.title, description: t.description, reward: 150, capacity: 1, worldKey: "help", competencies: { community: 1 } }).ok, t.key);
  const police = tue.filter((t) => t.jobCode === "police");
  assert.equal(police.length, 6);
  const last = new Map<string, string | null>(); const seen = new Set<string>();
  for (let n = 1; n <= 6; n += 1) { const [t] = drawPostings(police, last, () => 0.99); seen.add(t.key); last.set(t.key, day(n)); }
  assert.equal(seen.size, 6, "여섯 가지를 다 낸 뒤에야 다시 나온다");
  assert.equal(drawPostings(police, last)[0].key, [...seen][0], "그다음은 가장 오래된 것");
});

test("확인하고 보내기: 보내기 전에는 안 보이고, 고른 것만 한 번씩, 지난 공고는 마감, 맡은 학생은 끝낼 수 있음", async () => {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const teacher = { id: teacherId, classId };
  const made = await bulkCreateStudents(db, classId, [{ name: "가나", number: 1 }]);
  assert.ok(made.ok);
  const a = made.issued[0].studentId;
  assert.ok((await chooseJob(db, a, "reporter")).ok); await finishOnboarding(db, a);
  assert.equal((await postingDrafts(db, classId, day(8))).readers, 0);
  await setFeature(db, classId, a, "job_board", true);

  const board = await postingDrafts(db, classId, day(8));
  assert.deepEqual([board.schoolDay, board.readers, board.sentToday], [true, 1, 0]);
  assert.equal(board.drafts.length, JOBS.filter((j) => j.active !== false).length, "열린 직업마다 하나");
  assert.ok(!board.drafts.some((d) => d.key.startsWith("planner_")), "닫힌 직업은 빼고");
  assert.deepEqual((await postingDrafts(db, classId, day(8))).drafts, board.drafts, "새로 고쳐도 같은 초안");
  assert.notDeepEqual((await postingDrafts(db, classId, day(8), 1)).drafts, board.drafts, "다시 뽑기");
  assert.equal((await jobBoard(db, a, classId, day(8))).open.length, 0, "보내기 전에는 학생에게 보이지 않음");

  const keys = board.drafts.slice(0, 3).map((d) => d.key);
  assert.equal((await sendPostings(db, teacher, [], 150, day(8))).ok, false);
  assert.equal((await sendPostings(db, teacher, ["없는 업무"], 150, day(8))).ok, false);
  assert.equal((await sendPostings(db, teacher, keys, 9999, day(8))).ok, false, "정해진 보수만");
  assert.equal((await sendPostings(db, teacher, keys, 150, day(6))).ok, false, "주말에는 안 보냄");
  const sent = await sendPostings(db, teacher, keys, 150, day(8));
  assert.ok(sent.ok && sent.sent === 3);
  assert.equal((await sendPostings(db, teacher, keys, 150, day(8))).ok, false, "두 번 눌러도 한 번만");
  const open = (await jobBoard(db, a, classId, day(8))).open;
  assert.equal(open.length, 3);
  assert.ok((await applyPosting(db, a, open[0].id, day(8))).ok);

  const next = await postingDrafts(db, classId, day(9));
  assert.ok(!next.drafts.some((d) => keys.includes(d.key)), "방금 낸 업무는 바로 또 나오지 않음");
  assert.ok((await sendPostings(db, teacher, next.drafts.slice(0, 2).map((d) => d.key), 200, day(9))).ok);
  assert.equal((await classPostings(db, classId, day(9))).filter((p) => p.status === "open").length, 2, "지난 공고는 마감");
  const mine = (await jobBoard(db, a, classId, day(8))).mine[0].application!;
  assert.equal((await submitApplication(db, a, mine.id, { summary: "맡은 일을 끝냈어요" }, day(9))).ok, false, "지난 공고는 맡았어도 끝");
  const today = await jobBoard(db, a, classId, day(9));
  assert.deepEqual([today.open.length, today.mine.length], [2, 0], "오늘 공고만 보임");
});
