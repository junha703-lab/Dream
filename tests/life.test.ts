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
  requestSeat, reviewApplication, setPostingStatus, reviewSeatRequest, seatMap, submitApplication, classTaxTotals,
} from "../lib/server/services/life.ts";
import { applyMoney } from "../lib/server/services/money.ts";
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
  assert.equal(checkPosting({ title: "청소", description: "교실 청소하기", reward: 300, capacity: 1, worldKey: "space", competencies: { community: 1 } }).ok, false, "150·200·250꿈만");
  assert.equal(checkPosting({ title: "청소", description: "교실 청소하기", reward: 200, capacity: 1, worldKey: "space", competencies: {} }).ok, false, "역량 필요");
  assert.equal(checkPosting({ title: "청소", description: "교실 청소하기", reward: 200, capacity: 1, worldKey: "", competencies: { community: 1 } }).ok, false, "직업 세계 필요");
  assert.equal(slotsLeft(2, 3), 0);
  const base = { postingOpen: true, slotsLeft: 1, alreadyApplied: false, activeCount: 0, tookToday: false, phase: "sailing" as const, weekend: false };
  assert.ok(checkApply(base).ok);
  assert.equal(checkApply({ ...base, weekend: true }).ok, false);
  assert.equal(checkApply({ ...base, slotsLeft: 0 }).ok, false);
  assert.equal(checkApply({ ...base, activeCount: 2 }).ok, false);
  assert.equal(checkApply({ ...base, tookToday: true }).ok, false);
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

  assert.equal((await requestSeat(db, a, window1.id, day(1))).ok, false, "집·자리가 열리기 전에는 신청 불가");
  await setFeature(db, classId, a, "housing", true);
  await setFeature(db, classId, b, "housing", true);
  assert.equal((await requestSeat(db, a, window1.id, day(1))).ok, false, "선점비(1,500꿈)가 없으면 신청 불가");
  for (const id of [a, b]) await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: id, kind: "adjustment", cashDelta: 1600 }));
  assert.ok((await requestSeat(db, a, window1.id, day(1))).ok);
  assert.ok((await requestSeat(db, b, window1.id, day(1))).ok);
  const [first, second] = await pendingSeatRequests(db, classId);
  assert.ok((await reviewSeatRequest(db, classId, first.id, true)).ok);
  assert.equal((await reviewSeatRequest(db, classId, second.id, true)).ok, false, "같은 자리 두 번째 신청은 이미 처리됨");
  assert.equal((await classSeats(db, classId)).find((s) => s.id === window1.id)?.occupantId, null, "승인해도 자리 바꾸는 날 전에는 옮기지 않음");
  assert.equal((await seatMap(db, a, classId)).pendingStatus, "reserved");
  const mapB = await seatMap(db, b, classId);
  assert.equal(mapB.seats.find((s) => s.id === window1.id)?.taken, true, "예약된 자리는 다른 학생에게 사용 중");
  assert.equal("occupantId" in (mapB.seats[0] as object), false, "학생 화면에는 누가 앉았는지 싣지 않음");
  assert.equal((await requestSeat(db, b, window1.id, day(1))).ok, false, "사용 중인 자리");

  const basic1 = seatsList.find((s) => s.label === "기본 1")!;
  assert.ok((await assignSeat(db, classId, basic1.id, b)).ok, "교사가 바로 배정");

  for (const id of ids) await confirmTask(db, teacher, id, 1);
  assert.equal((await settle(db, teacher, 1, day(5))).ok, false, "1주차는 정산하지 않음");
  const { changeSeats } = await import("../lib/server/services/life.ts");
  const START = day(1);
  for (const n of [5, 8, 14, 16, 22, 36, 50]) assert.equal((await changeSeats(db, classId, START, day(n))).ok, false, `${n}일째는 바꾸는 날이 아님`);
  assert.equal((await seatMap(db, a, classId)).pendingStatus, "reserved");
  const swap = await changeSeats(db, classId, START, day(15));
  assert.ok(swap.ok && swap.moved === 1 && swap.placed === 1 && swap.kept === 1 && swap.unseated === 1, "3주차 월요일: 선점 먼저, 나머지는 무작위");
  assert.equal((await classSeats(db, classId)).find((s) => s.id === window1.id)?.occupantId, a);
  assert.equal((await seatMap(db, a, classId)).pendingStatus, null);
  for (const n of [29, 43]) assert.ok((await changeSeats(db, classId, START, day(n))).ok, "5주차와 7주차 월요일");
  assert.equal((await classSeats(db, classId)).find((s) => s.id === window1.id)?.occupantId, a, "선점 자리는 계속 그대로");
  assert.match((await requestSeat(db, b, window1.id, day(44)) as { message: string }).message, /모두 끝나서/, "세 번이 끝나면 신청도 끝");
  assert.ok((await assignSeat(db, classId, basic1.id, b)).ok);
  for (const id of ids) await confirmTask(db, teacher, id, 8);
  assert.ok((await settle(db, teacher, 2, day(12))).ok);
  const rentOf = async (id: string) => (await db.select().from(transactions).where(eq(transactions.studentId, id))).filter((t) => t.kind === "rent").map((t) => t.cashDelta);
  assert.deepEqual(await rentOf(a), [-400], "주거비(세금)는 어느 자리든 400");
  assert.deepEqual(await rentOf(b), [-400], "주거비(세금)는 어느 자리든 400");
  const feeOf = async (id: string) => (await db.select().from(transactions).where(eq(transactions.studentId, id))).filter((t) => t.kind === "seat_fee").map((t) => t.cashDelta);
  assert.deepEqual(await feeOf(a), [-1500], "신청해서 옮긴 학생만 선점비");
  assert.deepEqual(await feeOf(b), [], "선생님이 바로 앉힌 학생은 선점비 없음");
  assert.deepEqual(await classTaxTotals(db, classId), { rent: 800, seatFee: 1500 });
  assert.deepEqual(await rentOf(c), []);
  assert.ok((await openFlags(db, classId)).some((f) => f.kind === "no_seat" && f.studentId === c));
});

test("일자리 공고: 지원 → 인원 제한 → 제출 → 확인(보수·역량·공동체기금 조건) / 돌려보내기", async () => {
  const { db, classId, ids, teacher } = await classWithStudents(3);
  const [a, b, c] = ids;
  assert.ok((await createPosting(db, teacher, { title: "행사 포스터", description: "학급 행사 포스터 만들기", reward: 250, capacity: 1, worldKey: "express", competencies: { aesthetic_emotion: 1 } }, day(12))).ok);
  const postingId = (await jobBoard(db, a, classId, day(12))).open[0].id;

  assert.equal((await applyPosting(db, a, postingId, day(12))).ok, false, "공고 메뉴가 열리기 전");
  for (const id of ids) await confirmTask(db, teacher, id, 12);
  assert.equal((await applyPosting(db, a, postingId, day(12))).ok, false, "2주차가 되어도 기본업무 1번으로는 열리지 않는다");
  for (const id of ids) await setFeature(db, classId, id, "job_board", true);
  assert.equal((await applyPosting(db, a, postingId, day(13))).ok, false, "주말(토)에는 지원 쉼");
  assert.ok((await applyPosting(db, a, postingId, day(12))).ok);
  assert.equal((await applyPosting(db, b, postingId, day(12))).ok, false, "1명 모집");
  const appA = (await jobBoard(db, a, classId, day(12))).mine[0].application!;
  assert.ok((await cancelApplication(db, a, appA.id)).ok, "그만두면 자리가 돌아감");
  assert.ok((await applyPosting(db, b, postingId, day(12))).ok);
  assert.equal((await applyPosting(db, a, postingId, day(12))).ok, false, "자리가 다시 찼음");

  const appB = (await jobBoard(db, b, classId, day(12))).mine[0].application!;
  assert.equal((await submitApplication(db, c, appB.id, { summary: "남의 공고 제출" }, day(12))).ok, false, "다른 학생 제출 불가");
  await setFeature(db, classId, b, "job_board", false);
  assert.equal((await submitApplication(db, b, appB.id, { summary: "포스터를 만들어 게시했어요" }, day(12))).ok, false, "선생님이 다시 잠그면 제출도 막힘");
  await setFeature(db, classId, b, "job_board", true);
  assert.ok((await submitApplication(db, b, appB.id, { summary: "포스터를 만들어 게시했어요" }, day(12))).ok);
  const [pending] = await pendingApplications(db, classId);
  assert.ok((await reviewApplication(db, teacher, pending.id, "return", "사진을 붙여 주세요", day(12))).ok);
  assert.equal((await jobBoard(db, b, classId, day(12))).mine[0].application?.status, "working", "돌려보내면 다시 수행 중");
  assert.ok((await submitApplication(db, b, appB.id, { summary: "포스터 사진을 붙였어요" }, day(12))).ok);
  const cashBefore = (await getStudent(db, b))!.cash;
  const [again] = await pendingApplications(db, classId);
  assert.ok((await reviewApplication(db, teacher, again.id, "confirm", "", day(12))).ok);
  assert.equal((await reviewApplication(db, teacher, again.id, "confirm", "", day(12))).ok, false, "두 번 확인 불가");
  assert.equal((await getStudent(db, b))!.cash, cashBefore + 250, "보수는 한 번만");
  const [p] = await db.select().from(studentProgress).where(eq(studentProgress.studentId, b));
  assert.equal(p.postingsCompleted, 1);
  assert.equal((await competencyTotals(db, b)).aesthetic_emotion, 1);
  assert.equal(openFeatures(await unlockRows(db, b)).has("community_fund"), false, "저축은 아직이라 공동체기금은 잠김");

  const desk = await bankDesk(db, classId, day(12));
  assert.equal(desk.students, 3);
  assert.equal("names" in desk, false);
});

test("공고는 하루에 하나: 그만두면 다른 공고를 고르고, 끝내도 그날은 더 맡지 못하며, 하루가 지나면 사라진다", async () => {
  const { db, classId, ids: [a], teacher } = await classWithStudents(1);
  await setFeature(db, classId, a, "job_board", true);
  for (const title of ["첫째 공고", "둘째 공고", "셋째 공고"]) {
    assert.ok((await createPosting(db, teacher, { title, description: "교실에서 하는 일이에요", reward: 200, capacity: 2, worldKey: "express", competencies: { aesthetic_emotion: 1 } }, day(1))).ok);
  }
  const open = (await jobBoard(db, a, classId, day(1))).open;
  const [one, two, three] = ["첫째 공고", "둘째 공고", "셋째 공고"].map((t) => open.find((p) => p.title === t)!.id);
  const raced = await Promise.all([applyPosting(db, a, one, day(1)), applyPosting(db, a, two, day(1))]);
  assert.equal(raced.filter((r) => r.ok).length, 1, "한꺼번에 눌러도 하나만");
  const board = await jobBoard(db, a, classId, day(1));
  assert.equal(board.tookToday, true);
  assert.equal((await applyPosting(db, a, three, day(1))).ok, false, "하루에 하나");
  assert.ok((await cancelApplication(db, a, board.mine[0].application!.id)).ok);
  assert.equal((await jobBoard(db, a, classId, day(1))).tookToday, false);
  assert.ok((await applyPosting(db, a, three, day(1))).ok, "그만두면 하나 더");
  const app = (await jobBoard(db, a, classId, day(1))).mine[0].application!;
  assert.ok((await submitApplication(db, a, app.id, { summary: "맡은 일을 끝냈어요" }, day(1))).ok);
  assert.ok((await reviewApplication(db, teacher, app.id, "confirm", "", day(1))).ok);
  assert.equal((await applyPosting(db, a, one, day(1))).ok, false, "끝내도 그날은 더 맡지 못함");

  // 하루가 지나면 안 맡은 공고도, 맡은 공고도 사라진다
  assert.equal((await applyPosting(db, a, one, day(2))).ok, false, "어제 공고는 맡지 못함");
  const next = await jobBoard(db, a, classId, day(2));
  assert.deepEqual([next.open.length, next.mine.length, next.activeCount], [0, 0, 0]);
  const post = async (title: string, d: number) => {
    assert.ok((await createPosting(db, teacher, { title, description: "교실에서 하는 일이에요", reward: 200, capacity: 2, worldKey: "express", competencies: { aesthetic_emotion: 1 } }, day(d))).ok);
    const id = (await jobBoard(db, a, classId, day(d))).open.find((p) => p.title === title)!.id;
    assert.ok((await applyPosting(db, a, id, day(d))).ok, "새 날에는 다시 하나");
    return { id, app: (await jobBoard(db, a, classId, day(d))).mine[0].application!.id };
  };
  const late = await post("못 끝낸 공고", 2);
  assert.equal((await jobBoard(db, a, classId, day(3))).mine.length, 0, "맡았어도 사라짐");
  assert.equal((await submitApplication(db, a, late.app, { summary: "하루 늦게 냈어요" }, day(3))).ok, false, "지난 공고는 내지 못함");
  assert.equal((await setPostingStatus(db, classId, late.id, "open", day(3))).ok, false, "지난 공고는 다시 열지 못함");
  // 그날 낸 것은 화면에서 사라져도 나중에 확인받으면 보수를 받는다
  const inTime = await post("제때 낸 공고", 3);
  assert.ok((await submitApplication(db, a, inTime.app, { summary: "그날 끝냈어요" }, day(3))).ok);
  assert.equal((await jobBoard(db, a, classId, day(4))).mine.length, 0);
  const cash = (await getStudent(db, a))!.cash;
  assert.equal((await pendingApplications(db, classId)).length, 1);
  assert.ok((await reviewApplication(db, teacher, inTime.app, "confirm", "", day(4))).ok);
  assert.equal((await getStudent(db, a))!.cash, cash + 200);
  // 못 끝낸 공고가 쌓여도 새 공고를 맡는 데 막히지 않는다
  await post("또 못 끝낸 공고", 4); await post("마지막 공고", 5);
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
  assert.equal(list.find((s) => s.label === "3줄 2번")?.rent, 400, "뒷줄도 주거비는 같음");
  assert.equal(list[0].label, "1줄 1번");
  assert.ok((await assignSeat(db, classId, list[0].id, ids[0])).ok);
  const blocked = await replaceSeatsWithLayout(db, classId, CLASSROOM_PRESET.slice(0, 3));
  assert.equal(blocked.ok, false, "앉은 학생이 있으면 거절");
  assert.equal((await classSeats(db, classId)).length, 13);
});

test("자리 맞바꾸기: 두 학생이 서로의 자리를 예약하면 정산 때 함께 옮김", async () => {
  const { applySeatMoves } = await import("../lib/server/services/life.ts");
  const { db, classId, ids } = await classWithStudents(2);
  const [a, b] = ids;
  assert.ok((await createSeats(db, classId, [{ label: "앞", kind: "standard" }, { label: "뒤", kind: "back" }])).ok);
  const [front, back] = await classSeats(db, classId);
  assert.ok((await assignSeat(db, classId, front.id, a)).ok);
  assert.ok((await assignSeat(db, classId, back.id, b)).ok);
  for (const id of ids) await setFeature(db, classId, id, "housing", true);
  for (const id of ids) await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: id, kind: "adjustment", cashDelta: 1500 }));
  // 앉아 있는 자리는 바로 신청할 수 없으므로, 선생님 확인 흐름을 거친 예약을 직접 만든다
  const { seatRequests } = await import("../lib/server/db/schema.ts");
  await db.insert(seatRequests).values([{ classId, studentId: a, seatId: back.id, status: "reserved" }, { classId, studentId: b, seatId: front.id, status: "reserved" }]);
  assert.deepEqual(await applySeatMoves(db, classId), { moved: 2, returned: 0 });
  assert.equal((await getStudent(db, a))!.cash, 0, "선점비 1,500꿈");
  const after = await classSeats(db, classId);
  assert.equal(after.find((s) => s.id === back.id)?.occupantId, a);
  assert.equal(after.find((s) => s.id === front.id)?.occupantId, b);
});

test("출석: 평일 학교 시간에 하루 한 번, 선생님은 취소해서 꿈을 되돌림", async () => {
  const { checkIn, attendanceToday, classAttendance, cancelAttendance } = await import("../lib/server/services/attendance.ts");
  const { ECONOMY } = await import("../lib/odyssey/config.ts");
  const { db, classId, ids } = await classWithStudents(2);
  const [a, b] = ids;
  const at = (d: number, hourKst: number) => new Date(Date.parse(`${day(d)}T00:30:00Z`) + (hourKst - 9) * 3_600_000);
  const cash = async (id: string) => (await getStudent(db, id))!.cash;
  const before = await cash(a);
  assert.equal((await checkIn(db, a, at(1, 6))).ok, false, "학교 시간 전");
  assert.equal((await attendanceToday(db, a, classId, at(1, 6))).state, "closed_hours");
  assert.ok((await checkIn(db, a, at(1, 9))).ok);
  assert.equal(await cash(a), before + ECONOMY.attendanceReward);
  assert.equal((await checkIn(db, a, at(1, 10))).ok, false, "하루 한 번");
  assert.equal((await checkIn(db, a, at(6, 10))).ok, false, "토요일은 출석 없음");
  assert.ok((await checkIn(db, b, at(1, 9))).ok);
  const roll = await classAttendance(db, classId, day(1));
  assert.deepEqual(roll.map((r) => r.present), [true, true]);
  assert.ok((await cancelAttendance(db, classId, b, day(1))).ok);
  assert.equal((await cancelAttendance(db, classId, b, day(1))).ok, false, "두 번 취소 안 됨");
  assert.equal(await cash(b), before, "취소하면 꿈을 되돌림");
  assert.equal((await attendanceToday(db, b, classId, at(1, 11))).state, "cancelled");
  assert.equal((await checkIn(db, b, at(1, 11))).ok, false, "취소된 날은 다시 출석 못 함");
});

test("자리 선점비: 주급날에 현금이 모자라면 이동하지 않고 돌려보냄", async () => {
  const { applySeatMoves } = await import("../lib/server/services/life.ts");
  const { seatRequests } = await import("../lib/server/db/schema.ts");
  const { db, classId, ids: [a] } = await classWithStudents(1);
  assert.ok((await createSeats(db, classId, [{ label: "앞", kind: "standard" }])).ok);
  const [front] = await classSeats(db, classId);
  await db.insert(seatRequests).values({ classId, studentId: a, seatId: front.id, status: "reserved" });
  assert.deepEqual(await applySeatMoves(db, classId), { moved: 0, returned: 1 });
  assert.equal((await classSeats(db, classId))[0].occupantId, null);
});

test("무작위 배치: 선점한 학생은 그대로, 나머지는 남은 자리에 한 명씩, 예약이 남아 있으면 하지 않음", async () => {
  const { randomSeating, applySeatMoves } = await import("../lib/server/services/life.ts");
  const { shuffleSeating } = await import("../lib/odyssey/seat-layout.ts");
  const { seatRequests } = await import("../lib/server/db/schema.ts");
  const plan = shuffleSeating(["s1", "s2"], ["a", "b", "c"], () => 0.5);
  assert.equal(plan.length, 2, "자리보다 학생이 많으면 자리 수만큼");
  assert.equal(new Set(plan.map((p) => p.seatId)).size, 2);

  const { db, classId, ids } = await classWithStudents(3);
  const [a] = ids;
  assert.equal((await randomSeating(db, classId)).ok, false, "자리가 없으면 안 됨");
  assert.ok((await createSeats(db, classId, [{ label: "1", kind: "standard" }, { label: "2", kind: "standard" }, { label: "3", kind: "back" }, { label: "4", kind: "window" }])).ok);
  const [first, , back] = await classSeats(db, classId);
  await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: a, kind: "adjustment", cashDelta: 2000 }));
  await db.insert(seatRequests).values({ classId, studentId: a, seatId: back.id, status: "reserved" });
  assert.equal((await randomSeating(db, classId)).ok, false, "주급날 이동 전에는 섞지 않음");
  assert.deepEqual(await applySeatMoves(db, classId), { moved: 1, returned: 0 });
  assert.ok((await assignSeat(db, classId, first.id, ids[1])).ok);

  for (let round = 0; round < 5; round += 1) {
    const r = await randomSeating(db, classId);
    assert.ok(r.ok && r.placed === 2 && r.kept === 1 && r.unseated === 0);
    const after = await classSeats(db, classId);
    assert.equal(after.find((s) => s.id === back.id)?.occupantId, a, "선점 자리는 그대로");
    assert.ok(after.find((s) => s.id === back.id)?.claimed);
    const seated = after.map((s) => s.occupantId).filter(Boolean);
    assert.equal(new Set(seated).size, 3, "모두 한 자리씩");
  }
});

test("공고 대상: 고른 학생에게만 보이고 그 학생만 맡으며, 안 고르면 모두에게", async () => {
  const { db, classId, ids: [a, b, c], teacher } = await classWithStudents(3);
  for (const id of [a, b, c]) await setFeature(db, classId, id, "job_board", true);
  const { postingDrafts, sendPostings } = await import("../lib/server/services/drafts.ts");
  const input = { title: "특별한 심부름", description: "교실에서 하는 일이에요", reward: 200, capacity: 1, worldKey: "express", competencies: { aesthetic_emotion: 1 } };
  assert.ok((await createPosting(db, teacher, input, day(1), [a, a])).ok);
  assert.ok((await createPosting(db, teacher, { ...input, title: "모두의 공고" }, day(1))).ok);
  const seen = async (id: string) => (await jobBoard(db, id, classId, day(1))).open.map((p) => [p.title, p.forMe]).sort();
  assert.deepEqual(await seen(a), [["모두의 공고", false], ["특별한 심부름", true]]);
  assert.deepEqual(await seen(b), [["모두의 공고", false]]);
  const special = (await jobBoard(db, a, classId, day(1))).open.find((p) => p.forMe)!;
  assert.equal("targets" in special, false, "학생 화면에는 누구에게 갔는지 싣지 않음");
  assert.equal((await applyPosting(db, b, special.id, day(1))).ok, false, "받지 않은 학생은 주소를 알아도 못 맡음");
  assert.ok((await applyPosting(db, a, special.id, day(1))).ok);
  assert.equal((await createPosting(db, teacher, input, day(1), ["00000000-0000-4000-8000-000000000000"])).ok, false, "우리 반 학생만");

  // 뽑아 보내는 공고: 고른 두 명이 모두 맡을 수 있게 자리도 둘 이상
  const { drafts } = await postingDrafts(db, classId, day(2));
  assert.ok((await sendPostings(db, teacher, [drafts[0].key], 150, day(2), [b, c])).ok);
  assert.equal((await jobBoard(db, a, classId, day(2))).open.length, 0);
  const forB = (await jobBoard(db, b, classId, day(2))).open;
  assert.equal(forB.length, 1);
  assert.equal(forB[0].job, drafts[0].jobTitle, "뽑은 공고는 직업 이름");
  assert.equal(special.job, "알리고 표현하는 일", "직접 만든 공고는 직업 세계");
  for (const id of [b, c]) assert.ok((await applyPosting(db, id, forB[0].id, day(2))).ok);
});
