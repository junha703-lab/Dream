// 2단계 생활 규칙(자리·공고)과 실제 DB 시나리오.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { checkApply, checkPosting, generateSeats, parseSeatLines, slotsLeft } from "../lib/odyssey/life.ts";
import { settleWeek } from "../lib/odyssey/economy.ts";
import { POSTING_TEMPLATES } from "../lib/odyssey/config.ts";
import { openPglite } from "../lib/server/db/client.ts";
import { studentProgress, transactions } from "../lib/server/db/schema.ts";
import { createClassWithTeacher, bulkCreateStudents, reviewSubmission, pendingSubmissions, settle, setFeature, openFlags } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding, getStudent, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import {
  applyPosting, assignSeat, bankDesk, cancelApplication, classSeats, createPosting, createSeats, jobBoard, pendingApplications, pendingSeatRequests,
  requestSeat, reviewApplication, reviewSeatRequest, seatMap, submitApplication,
} from "../lib/server/services/life.ts";
import { openFeatures, unlockRows, competencyTotals } from "../lib/server/services/progress.ts";
import { addDays } from "../lib/odyssey/calendar.ts";

test("자리 이름 읽기: 종류는 영어·한글 모두, 겹치는 이름은 거름", () => {
  const r = parseSeatLines("1분단 앞 창가자리\n1분단 뒤\n2분단 window\n1분단 뒤\n\n");
  assert.deepEqual(r.seats, [{ label: "1분단 앞", kind: "window" }, { label: "1분단 뒤", kind: "standard" }, { label: "2분단", kind: "window" }]);
  assert.deepEqual(r.invalid, ["1분단 뒤"]);
  const g = generateSeats({ standard: 2, wide: 1 }, new Set(["기본 1"]));
  assert.deepEqual(g.map((s) => s.label), ["기본 2", "기본 3", "넓은 1"]);
});

test("공고 입력 검사와 지원 조건", () => {
  assert.ok(checkPosting({ ...POSTING_TEMPLATES[0], competencies: { ...POSTING_TEMPLATES[0].competencies } }).ok, "예시 공고는 모두 통과");
  for (const t of POSTING_TEMPLATES) assert.ok(checkPosting({ ...t, competencies: { ...t.competencies } }).ok, t.title);
  assert.equal(checkPosting({ title: "청소", description: "교실 청소하기", reward: 250, capacity: 1, worldKey: "space", competencies: { community: 1 } }).ok, false, "100꿈 단위");
  assert.equal(checkPosting({ title: "청소", description: "교실 청소하기", reward: 200, capacity: 1, worldKey: "space", competencies: {} }).ok, false, "역량 필요");
  assert.equal(checkPosting({ title: "청소", description: "교실 청소하기", reward: 200, capacity: 1, worldKey: "", competencies: { community: 1 } }).ok, false, "직업 세계 필요");
  assert.equal(slotsLeft(2, 3), 0);
  const base = { postingOpen: true, slotsLeft: 1, alreadyApplied: false, activeCount: 0, phase: "sailing" as const, weekend: false };
  assert.ok(checkApply(base).ok);
  assert.equal(checkApply({ ...base, weekend: true }).ok, false);
  assert.equal(checkApply({ ...base, slotsLeft: 0 }).ok, false);
  assert.equal(checkApply({ ...base, activeCount: 2 }).ok, false);
});

test("정산: 자리를 쓰는 학급에서 자리가 없으면 교사 확인 목록", () => {
  assert.deepEqual(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 1, rent: 0, hasSeat: false }).flags, ["no_seat"]);
  assert.deepEqual(settleWeek({ week: 1, cash: 0, savings: 0, tasksConfirmedThisWeek: 1, rent: 0, hasSeat: false }).flags, [], "1주차는 주거비 없음");
  assert.deepEqual(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 1, rent: 0 }).flags, [], "자리를 안 쓰는 학급");
});

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

async function classWithStudents(n: number) {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, Array.from({ length: n }, (_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((s) => s.studentId);
  for (const [i, id] of ids.entries()) {
    assert.ok((await chooseJob(db, id, i % 2 ? "reporter" : "banker")).ok);
    await finishOnboarding(db, id);
  }
  return { db, classId, ids, teacher: { id: teacherId, classId, startDate: START } };
}

async function confirmTask(db: Awaited<ReturnType<typeof openPglite>>, teacher: { id: string; classId: string }, studentId: string, d: number) {
  const student = await getStudent(db, studentId);
  const [task] = await tasksForJob(db, student!.jobCode);
  assert.ok((await submitTask(db, studentId, { taskKey: task.key, summary: "오늘 맡은 일을 했어요" }, day(d))).ok);
  const pending = (await pendingSubmissions(db, teacher.classId)).filter((p) => p.studentName === student!.name);
  for (const p of pending) assert.ok((await reviewSubmission(db, teacher, p.id, "confirm", "", day(d))).ok);
}

test("자리: 신청 → 승인 → 2주차 정산에서 주거비, 자리 없는 학생은 확인 목록", async () => {
  const { db, classId, ids, teacher } = await classWithStudents(3);
  const [a, b, c] = ids;
  assert.ok((await createSeats(db, classId, [{ label: "창가 1", kind: "window" }, { label: "기본 1", kind: "standard" }])).ok);
  const seatsList = await classSeats(db, classId);
  const window1 = seatsList.find((s) => s.label === "창가 1")!;

  assert.equal((await requestSeat(db, a, window1.id)).ok, false, "집·자리가 열리기 전에는 신청 불가");
  await setFeature(db, classId, a, "housing", true);
  await setFeature(db, classId, b, "housing", true);
  assert.ok((await requestSeat(db, a, window1.id)).ok);
  assert.ok((await requestSeat(db, b, window1.id)).ok);
  const [first, second] = await pendingSeatRequests(db, classId);
  assert.ok((await reviewSeatRequest(db, classId, first.id, true)).ok);
  assert.equal((await reviewSeatRequest(db, classId, second.id, true)).ok, false, "같은 자리 두 번째 신청은 이미 처리됨");
  const mapB = await seatMap(db, b, classId);
  assert.equal(mapB.seats.find((s) => s.id === window1.id)?.taken, true);
  assert.equal("occupantId" in (mapB.seats[0] as object), false, "학생 화면에는 누가 앉았는지 싣지 않음");
  assert.equal((await requestSeat(db, b, window1.id)).ok, false, "사용 중인 자리");

  const basic1 = seatsList.find((s) => s.label === "기본 1")!;
  assert.ok((await assignSeat(db, classId, basic1.id, b)).ok, "교사가 바로 배정");

  for (const id of ids) await confirmTask(db, teacher, id, 1);
  assert.ok((await settle(db, teacher, 1, day(5))).ok);
  for (const id of ids) await confirmTask(db, teacher, id, 8);
  assert.ok((await settle(db, teacher, 2, day(12))).ok);
  const rentOf = async (id: string) => (await db.select().from(transactions).where(eq(transactions.studentId, id))).filter((t) => t.kind === "rent").map((t) => t.cashDelta);
  assert.deepEqual(await rentOf(a), [-300], "창가 자리 300");
  assert.deepEqual(await rentOf(b), [-200], "기본 자리 200");
  assert.deepEqual(await rentOf(c), []);
  assert.ok((await openFlags(db, classId)).some((f) => f.kind === "no_seat" && f.studentId === c));
});

test("일자리 공고: 지원 → 인원 제한 → 제출 → 확인(보수·역량·공동체기금 조건) / 돌려보내기", async () => {
  const { db, classId, ids, teacher } = await classWithStudents(3);
  const [a, b, c] = ids;
  assert.ok((await createPosting(db, teacher, { title: "행사 포스터", description: "학급 행사 포스터 만들기", reward: 400, capacity: 1, worldKey: "express", competencies: { aesthetic_emotion: 1 } })).ok);
  const postingId = (await jobBoard(db, a, classId)).open[0].id;

  assert.equal((await applyPosting(db, a, postingId, day(12))).ok, false, "공고 메뉴가 열리기 전");
  // D12(바닥일)가 되면 모두에게 열린다
  for (const id of ids) await confirmTask(db, teacher, id, 12);
  assert.equal((await applyPosting(db, a, postingId, day(13))).ok, false, "주말(토)에는 지원 쉼");
  assert.ok((await applyPosting(db, a, postingId, day(12))).ok);
  assert.equal((await applyPosting(db, b, postingId, day(12))).ok, false, "1명 모집");
  const appA = (await jobBoard(db, a, classId)).mine[0].application!;
  assert.ok((await cancelApplication(db, a, appA.id)).ok, "그만두면 자리가 돌아감");
  assert.ok((await applyPosting(db, b, postingId, day(12))).ok);
  assert.equal((await applyPosting(db, a, postingId, day(12))).ok, false, "자리가 다시 찼음");

  const appB = (await jobBoard(db, b, classId)).mine[0].application!;
  assert.equal((await submitApplication(db, c, appB.id, { summary: "남의 공고 제출" }, day(12))).ok, false, "다른 학생 제출 불가");
  await setFeature(db, classId, b, "job_board", false);
  assert.equal((await submitApplication(db, b, appB.id, { summary: "포스터를 만들어 게시했어요" }, day(12))).ok, false, "선생님이 다시 잠그면 제출도 막힘");
  await setFeature(db, classId, b, "job_board", true);
  assert.ok((await submitApplication(db, b, appB.id, { summary: "포스터를 만들어 게시했어요" }, day(12))).ok);
  const [pending] = await pendingApplications(db, classId);
  assert.ok((await reviewApplication(db, teacher, pending.id, "return", "사진을 붙여 주세요", day(12))).ok);
  assert.equal((await jobBoard(db, b, classId)).mine[0].application?.status, "working", "돌려보내면 다시 수행 중");
  assert.ok((await submitApplication(db, b, appB.id, { summary: "포스터 사진을 붙였어요", evidenceUrl: "https://example.com/p.jpg" }, day(12))).ok);
  const cashBefore = (await getStudent(db, b))!.cash;
  const [again] = await pendingApplications(db, classId);
  assert.ok((await reviewApplication(db, teacher, again.id, "confirm", "", day(12))).ok);
  assert.equal((await reviewApplication(db, teacher, again.id, "confirm", "", day(12))).ok, false, "두 번 확인 불가");
  assert.equal((await getStudent(db, b))!.cash, cashBefore + 400, "보수는 한 번만");
  const [p] = await db.select().from(studentProgress).where(eq(studentProgress.studentId, b));
  assert.equal(p.postingsCompleted, 1);
  assert.equal((await competencyTotals(db, b)).aesthetic_emotion, 1);
  assert.equal(openFeatures(await unlockRows(db, b)).has("community_fund"), false, "저축은 아직이라 공동체기금은 잠김");

  const desk = await bankDesk(db, classId, day(12));
  assert.equal(desk.students, 3);
  assert.equal("names" in desk, false);
});

test("교실 배치도: 위치 읽기·이름 붙이기·잘못된 배치 거르기", async () => {
  const { CLASSROOM_PRESET, layoutLabels, parseLayout, seatPosition, layoutOrder } = await import("../lib/odyssey/seat-layout.ts");
  assert.equal(CLASSROOM_PRESET.length, 13, "6학년 1반 사진대로 13자리");
  assert.deepEqual(CLASSROOM_PRESET.filter((c) => c.kind === "back").map((c) => c.row), [3, 3, 3], "칠판에서 가장 먼 뒷줄이 뒷자리");
  assert.deepEqual(seatPosition(layoutOrder(3, 4)), { row: 3, col: 4 });
  assert.equal(seatPosition(2), null, "예전 방식(0,1,2…) 자리는 위치 없음");
  assert.deepEqual(layoutLabels([{ row: 1, col: 1, kind: "window" }, { row: 1, col: 4, kind: "standard" }, { row: 3, col: 2, kind: "back" }]), ["1줄 1번", "1줄 2번", "3줄 1번"]);
  assert.equal(parseLayout(JSON.stringify([{ row: 1, col: 1, kind: "standard" }, { row: 1, col: 1, kind: "window" }])).ok, false, "같은 칸 두 번");
  assert.equal(parseLayout(JSON.stringify([{ row: 9, col: 1, kind: "standard" }])).ok, false, "배치도 밖");
  assert.equal(parseLayout(JSON.stringify([{ row: 1, col: 1, kind: "palace" }])).ok, false, "모르는 종류");
  assert.equal(parseLayout("[]").ok, false);
});

test("교실 배치도로 자리 만들기: 학생이 앉아 있으면 바꾸지 않음", async () => {
  const { replaceSeatsWithLayout } = await import("../lib/server/services/life.ts");
  const { CLASSROOM_PRESET } = await import("../lib/odyssey/seat-layout.ts");
  const { db, classId, ids } = await classWithStudents(1);
  assert.ok((await createSeats(db, classId, [{ label: "기본 1", kind: "standard" }])).ok);
  assert.ok((await replaceSeatsWithLayout(db, classId, CLASSROOM_PRESET)).ok, "빈 자리만 있으면 새 배치로 바꿈");
  const list = await classSeats(db, classId);
  assert.equal(list.length, 13);
  assert.equal(list.find((s) => s.label === "3줄 2번")?.rent, 400, "뒷줄 가운데는 뒷자리 주거비");
  assert.equal(list[0].label, "1줄 1번");
  assert.ok((await assignSeat(db, classId, list[0].id, ids[0])).ok);
  const blocked = await replaceSeatsWithLayout(db, classId, CLASSROOM_PRESET.slice(0, 3));
  assert.equal(blocked.ok, false, "앉은 학생이 있으면 거절");
  assert.equal((await classSeats(db, classId)).length, 13);
});
