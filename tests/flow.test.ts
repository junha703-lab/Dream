// 요청서 완료 기준 시나리오 A~E를 실제 Postgres(PGlite, 메모리)로 돌린다.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite, type Db } from "../lib/server/db/client.ts";
import { credentials, students, transactions } from "../lib/server/db/schema.ts";
import { changeStudentPin, loginStudent, loginTeacher, sessionUser, endSession, MAX_FAILED } from "../lib/server/services/auth.ts";
import { bulkCreateStudents, createClassWithTeacher, resetStudentPin, reviewSubmission, setFeature, setStudentStatus, changeStudentJob, setStageOverride, settle, settleableWeeks, pendingSubmissions, roster } from "../lib/server/services/teacher.ts";
import { randomSeating, replaceSeatsWithLayout } from "../lib/server/services/life.ts";
import { CLASSROOM_PRESET } from "../lib/odyssey/seat-layout.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { chooseJob, finishOnboarding, getStudent, saveMoney, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import { openFeatures, syncUnlocks, unlockRows, unseenUnlocks } from "../lib/server/services/progress.ts";
import { addDays } from "../lib/odyssey/calendar.ts";

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

async function setup() {
  const db: Db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  return { db, classId, teacher: { id: teacherId, classId, startDate: START } };
}

async function open(db: Db, studentId: string) {
  return [...openFeatures(await unlockRows(db, studentId))].sort();
}

test("시나리오 A·B·C: 계정 생성 → 임시 PIN 로그인 → 새 PIN → 재로그인 → PIN 초기화", async () => {
  const { db, classId } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }, { name: "김민준", number: 2 }, { name: "박서윤", number: 1 }]);
  assert.ok(created.ok);
  assert.equal(created.issued.length, 2, "같은 번호는 건너뜀, 동명이인은 허용");
  assert.equal(created.skipped[0].reason, "같은 번호가 이미 있음");
  const minjun = created.issued[0];

  // PIN 원문은 DB에 없다
  const [cred] = await db.select().from(credentials).where(eq(credentials.userId, minjun.studentId));
  assert.ok(!cred.pinHash.includes(minjun.pin));

  const first = await loginStudent(db, { classCode: "603", name: "김 민준", pin: minjun.pin });
  assert.ok(first.ok && first.firstLogin);
  assert.equal(first.userId, minjun.studentId);

  assert.equal((await changeStudentPin(db, minjun.studentId, "2580", "2581")).ok, false);
  assert.equal((await changeStudentPin(db, minjun.studentId, minjun.pin, minjun.pin)).ok, false, "임시 PIN 그대로는 안 됨");
  assert.ok((await changeStudentPin(db, minjun.studentId, "2580", "2580")).ok);
  assert.equal((await getStudent(db, minjun.studentId))?.firstLogin, false);

  await endSession(db, first.token);
  assert.equal(await sessionUser(db, first.token), null, "로그아웃하면 세션이 사라짐");
  assert.equal((await loginStudent(db, { classCode: "603", name: "김민준", pin: minjun.pin })).ok, false, "예전 임시 PIN은 더 이상 안 됨");
  const again = await loginStudent(db, { classCode: "603", name: "김민준", pin: "2580" });
  assert.ok(again.ok && !again.firstLogin);

  const reset = await resetStudentPin(db, classId, minjun.studentId);
  assert.ok(reset.ok);
  assert.equal(await sessionUser(db, again.token), null, "PIN 초기화하면 로그인 중이던 기기도 로그아웃");
  const afterReset = await loginStudent(db, { classCode: "603", name: "김민준", pin: reset.issued.pin });
  assert.ok(afterReset.ok && afterReset.firstLogin);
  assert.ok((await loginTeacher(db, { classCode: "603", name: "담임", pin: "1357" })).ok);
});

test("PIN 5회 실패 → 10분 보안 대기 → 대기 후 다시 로그인", async () => {
  const { db, classId } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "이지우", number: 3 }]);
  assert.ok(created.ok);
  const { pin } = created.issued[0];
  const wrong = pin === "0000" ? "1111" : "0000";
  const t0 = new Date("2027-03-08T00:00:00Z");
  for (let i = 0; i < MAX_FAILED; i += 1) await loginStudent(db, { classCode: "603", name: "이지우", pin: wrong }, t0);
  const locked = await loginStudent(db, { classCode: "603", name: "이지우", pin }, t0);
  assert.equal(locked.ok, false);
  assert.equal(!locked.ok && locked.code, "LOCKED", "맞는 PIN이어도 대기 중에는 안 됨");
  const later = new Date(t0.getTime() + 11 * 60_000);
  assert.ok((await loginStudent(db, { classCode: "603", name: "이지우", pin }, later)).ok);
  const rows = await roster(db, classId);
  assert.equal(rows[0].securityWait, false);
});

test("시나리오 D: 기본업무 → 첫 월급 → 지갑·은행 → 첫 저축 → 집 → 공고 → 역량, 학생별로 따로", async () => {
  const { db, classId, teacher } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }, { name: "박서윤", number: 2 }]);
  assert.ok(created.ok);
  const [a, b] = created.issued.map((x) => x.studentId);

  assert.deepEqual(await open(db, a), [], "처음에는 기본직업만");
  assert.ok((await chooseJob(db, a, "reporter")).ok);
  assert.equal((await chooseJob(db, a, "designer")).ok, false, "직업은 한 번만 고름");
  await finishOnboarding(db, a);
  const tasks = await tasksForJob(db, "reporter");

  assert.equal((await submitTask(db, a, { taskKey: tasks[0].key, summary: "운동회 소식 기사" }, day(6))).ok, false, "주말은 정박일");
  assert.equal((await submitTask(db, a, { taskKey: "designer_poster", summary: "남의 직업 업무" }, day(1))).ok, false);
  assert.ok((await submitTask(db, a, { taskKey: tasks[0].key, summary: "운동회 소식 기사를 썼어요" }, day(1))).ok);
  assert.equal((await submitTask(db, a, { taskKey: tasks[0].key, summary: "같은 업무 또 제출" }, day(1))).ok, false, "확인 대기 중인 업무는 다시 못 냄");

  const [pending] = await pendingSubmissions(db, classId);
  const reviewed = await reviewSubmission(db, teacher, pending.id, "confirm", "", day(1));
  assert.ok(reviewed.ok && reviewed.firstSalary);
  assert.deepEqual(await open(db, a), ["competencies", "wallet"], "첫 업무 확인 → 지갑만 (한 번에 하나씩)");
  assert.ok((await unseenUnlocks(db, a)).includes("wallet"), "해금 축하를 보여 줄 기능");
  assert.equal((await getStudent(db, a))?.cash, 0, "첫 확인에는 돈을 주지 않음(주급날에 주급)");
  assert.equal((await saveMoney(db, a, 100, day(1))).ok, false, "은행은 아직");

  const confirmNext = async (taskKey: string, summary: string, d: number) => {
    assert.ok((await submitTask(db, a, { taskKey, summary }, day(d))).ok);
    const [p] = await pendingSubmissions(db, classId);
    await reviewSubmission(db, teacher, p.id, "confirm", "", day(d));
  };
  await confirmNext(tasks[1].key, "친구 인터뷰를 했어요", 2);
  assert.deepEqual(await open(db, a), ["bank", "competencies", "wallet"], "기본업무 2번 → 바로 은행");

  assert.equal((await saveMoney(db, b, 100, day(3))).ok, false, "은행이 잠긴 학생은 저축 불가");
  assert.equal((await saveMoney(db, a, 100, day(3))).ok, false, "인턴 주간이라 저축할 꿈이 없음");
  await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: a, kind: "attendance", cashDelta: 200, memo: "출석 5일" }));
  const saved = await saveMoney(db, a, 100, day(5));
  assert.ok(saved.ok);
  assert.deepEqual(saved.unlocked, ["housing", "badges"], "첫 저축 → 바로 집·자리와 첫 배지");

  assert.ok(!(await open(db, a)).includes("job_board"), "기본업무 2번으로는 아직");
  await confirmNext(tasks[0].key, "학급 소식을 또 썼어요", 5);
  assert.ok((await open(db, a)).includes("job_board"), "기본업무 3번 → 바로 일자리 공고");

  assert.deepEqual(await open(db, b), [], "다른 학생은 그대로");

  // 바닥일: 2주차 목요일이 되면 박서윤도 핵심 기능이 열린다
  await syncUnlocks(db, b, 11);
  assert.deepEqual(await open(db, b), ["bank", "competencies", "housing", "wallet"], "일자리 공고는 날짜로 열리지 않는다");
});

test("시나리오 E 준비: 교사가 다시 잠근 기능은 자동 규칙이 다시 열지 않는다", async () => {
  const { db, classId } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }]);
  assert.ok(created.ok);
  const id = created.issued[0].studentId;
  await syncUnlocks(db, id, 12);
  assert.ok((await open(db, id)).includes("housing"));
  await setFeature(db, classId, id, "housing", false);
  await syncUnlocks(db, id, 14);
  assert.ok(!(await open(db, id)).includes("housing"));
  await setFeature(db, classId, id, "my_room", true);
  assert.ok((await open(db, id)).includes("my_room"), "교사 강제 해금");
});

test("사용 중지된 계정은 로그인할 수 없다", async () => {
  const { db, classId } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "최하준", number: 4 }]);
  assert.ok(created.ok);
  await setStudentStatus(db, classId, created.issued[0].studentId, "disabled");
  const r = await loginStudent(db, { classCode: "603", name: "최하준", pin: created.issued[0].pin });
  assert.equal(!r.ok && r.code, "DISABLED");
});

test("금요일 정산: 주급·이자는 한 번만, 업무가 없으면 교사 확인 목록", async () => {
  const { db, classId, teacher } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }, { name: "박서윤", number: 2 }]);
  assert.ok(created.ok);
  const [a] = created.issued.map((x) => x.studentId);
  await chooseJob(db, a, "reporter");
  const [task] = await tasksForJob(db, "reporter");
  await submitTask(db, a, { taskKey: task.key, summary: "학급 뉴스를 썼어요" }, day(1));
  const [p] = await pendingSubmissions(db, classId);
  await reviewSubmission(db, teacher, p.id, "confirm", "", day(1));

  assert.equal((await settle(db, teacher, 1, day(5))).ok, false, "1주차는 인턴 주간이라 정산하지 않음");
  assert.equal((await getStudent(db, a))?.cash, 0);

  await submitTask(db, a, { taskKey: task.key, summary: "학급 뉴스를 또 썼어요" }, day(8));
  const [p2] = await pendingSubmissions(db, classId);
  await reviewSubmission(db, teacher, p2.id, "confirm", "", day(8));
  assert.equal((await settle(db, teacher, 2, day(9))).ok, false, "주급날 전에는 정산 불가");
  const r = await settle(db, teacher, 2, day(12));
  assert.ok(r.ok);
  assert.equal(r.paid, 1); assert.equal(r.flagged, 1);
  assert.equal((await getStudent(db, a))?.cash, 1000, "2주차부터 주급");
  assert.equal((await settle(db, teacher, 2, day(12))).ok, false, "같은 주는 한 번만");
  const [s] = await db.select().from(students).where(eq(students.id, a));
  assert.equal(s.savings, 0);
});

test("1주차는 정산에서 빠진다: 업무·자리·저축이 있어도 주급·주거비·이자가 없고, 2주차부터 정산한다", async () => {
  const { db, classId, teacher } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }, { name: "박서윤", number: 2 }]);
  assert.ok(created.ok);
  const [a, b] = created.issued.map((x) => x.studentId);
  await chooseJob(db, a, "reporter");
  assert.ok((await replaceSeatsWithLayout(db, classId, CLASSROOM_PRESET)).ok);
  assert.ok((await randomSeating(db, classId)).ok);
  const [task] = await tasksForJob(db, "reporter");
  await submitTask(db, a, { taskKey: task.key, summary: "학급 뉴스를 썼어요" }, day(1));
  const [p] = await pendingSubmissions(db, classId);
  await reviewSubmission(db, teacher, p.id, "confirm", "", day(1));
  await applyMoney(db, { studentId: a, kind: "adjustment", cashDelta: 500, savingsDelta: 500, memo: "준비", idempotencyKey: "seed:a" });
  await applyMoney(db, { studentId: b, kind: "adjustment", cashDelta: 500, memo: "준비", idempotencyKey: "seed:b" });

  assert.deepEqual(await settleableWeeks(db, classId, START, day(5)), []);
  assert.equal((await settle(db, teacher, 1, day(5))).ok, false);
  const rows = (await db.select().from(transactions)).filter((t) => !t.idempotencyKey?.startsWith("seed:"));
  assert.deepEqual(rows.map((t) => [t.studentId, t.kind, t.cashDelta, t.savingsDelta]), [], "아무 돈도 움직이지 않음");
  assert.equal((await getStudent(db, a))?.cash, 500);
  assert.equal((await getStudent(db, b))?.cash, 500);
  assert.deepEqual(await settleableWeeks(db, classId, START, day(12)), [2]);
});

test("교사 예외: 성장단계 조정은 학생 화면 값에도 반영, 직업을 비우면 직업 고르기부터 다시", async () => {
  const { db, classId } = await setup();
  const created = await bulkCreateStudents(db, classId, [{ name: "김민준", number: 1 }]);
  assert.ok(created.ok);
  const id = created.issued[0].studentId;
  assert.ok((await chooseJob(db, id, "reporter")).ok);
  await finishOnboarding(db, id);
  assert.ok((await setStageOverride(db, classId, id, 5)).ok);
  assert.equal((await getStudent(db, id))?.stageOverride, 5);
  assert.ok((await changeStudentJob(db, classId, id, "banker")).ok);
  assert.equal((await getStudent(db, id))?.onboarded, true, "다른 직업으로 바꾸면 그대로 이어감");
  assert.ok((await changeStudentJob(db, classId, id, null)).ok);
  assert.equal((await getStudent(db, id))?.onboarded, false);
  assert.ok((await chooseJob(db, id, "reporter")).ok, "다시 고를 수 있음");
});

test("운영 DB 준비 스크립트: 한글 경로에서도 마이그레이션 폴더를 찾는다", async () => {
  const { readFile } = await import("node:fs/promises");
  const script = await readFile(new URL("../scripts/setup-db.ts", import.meta.url), "utf8");
  assert.ok(script.includes("fileURLToPath(new URL(\"../drizzle\""));
  assert.ok(!script.includes(".pathname"));
});

test("첫 비밀번호: 학급코드 601의 1번은 6101, 13번은 6113, 처음 로그인하면 꼭 바꿔야 함", async () => {
  const { firstPin } = await import("../lib/server/pin.ts");
  assert.equal(firstPin("601", 1), "6101");
  assert.equal(firstPin("601", 13), "6113");
  assert.equal(firstPin("503", 7), "5307");
  assert.match(firstPin("6-1", 1), /^\d{4}$/, "다른 모양의 학급코드는 무작위");
  const db = await openPglite();
  const { classId } = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "1357" });
  const created = await bulkCreateStudents(db, classId, [{ name: "강예슬", number: 1 }, { name: "조예은", number: 13 }]);
  assert.ok(created.ok);
  assert.deepEqual(created.issued.map((s) => s.pin), ["6101", "6113"]);
  const login = await loginStudent(db, { classCode: "601", name: "조예은", pin: "6113" });
  assert.ok(login.ok);
  const id = created.issued[1].studentId;
  assert.equal((await changeStudentPin(db, id, "6113", "6113")).ok, false, "첫 비밀번호 그대로는 쓸 수 없음");
  const reset = await resetStudentPin(db, classId, created.issued[0].studentId);
  assert.ok(reset.ok && reset.issued.pin === "6101", "다시 발급해도 같은 규칙");
});

test("같은 업무는 하루에 한 번, 확인 전이어도 다음 날 또 기록할 수 있음(비서처럼 매일 하는 업무)", async () => {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "1357", startDate: "2027-03-08" });
  const created = await bulkCreateStudents(db, classId, [{ name: "이윤호", number: 11 }]);
  assert.ok(created.ok);
  const id = created.issued[0].studentId;
  assert.ok((await chooseJob(db, id, "environment")).ok);
  const tasks = await tasksForJob(db, "environment");
  assert.ok(tasks[0].required, "1인1역 확인은 매일 하는 고정 업무");
  assert.deepEqual(tasks.map((t) => t.title), ["1인1역 확인하기", "쓰레기 줍기", "자리 정돈 도와주기", "교실 공기 바꾸기"]);
  const day = (n: number) => addDays("2027-03-08", n - 1);
  const secretary = { taskKey: tasks[0].key, summary: "검사표를 확인해서 냈어요" };
  assert.ok((await submitTask(db, id, secretary, day(1))).ok);
  assert.equal((await submitTask(db, id, secretary, day(1))).ok, false, "같은 날 두 번은 안 됨");
  assert.ok((await submitTask(db, id, secretary, day(2))).ok, "어제 것이 확인 전이어도 오늘 것은 기록");
  const teacher = { id: teacherId, classId, startDate: "2027-03-08" };
  const [first] = await pendingSubmissions(db, classId);
  assert.ok((await reviewSubmission(db, teacher, first.id, "return", "검사표를 다시 봐 주세요", day(2))).ok);
  assert.equal((await pendingSubmissions(db, classId)).length, 1);
});

test("직업 목록: 행사기획자 대신 경찰관, 고를 수 있는 직업은 13개", async () => {
  const { jobChoices } = await import("../lib/server/services/student.ts");
  const db = await openPglite();
  const { classId } = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "1357" });
  const created = await bulkCreateStudents(db, classId, [{ name: "이윤호", number: 11 }]);
  assert.ok(created.ok);
  const list = await jobChoices(db, classId);
  assert.equal(list.length, 13);
  assert.ok(!list.some((j) => j.code === "planner"), "행사기획자는 새로 고를 수 없음");
  const police = list.find((j) => j.code === "police");
  assert.deepEqual(police?.tasks.map((t) => t.title), ["🛡️ 안전 한 바퀴", "📣 오늘의 안전 약속", "✋ 멈춰! 도와주기", "🚶 뛰는 학생 단속하기"]);
  assert.equal((await chooseJob(db, created.issued[0].studentId, "planner")).ok, false);
  assert.ok((await chooseJob(db, created.issued[0].studentId, "police")).ok);
});
