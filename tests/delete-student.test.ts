// 학생 계정 지우기: 이름 확인, 다른 반 보호, 기록·로그인 정보까지 삭제, 다른 학생은 그대로
import test from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { openPglite } from "../lib/server/db/client.ts";
import { credentials, seats, sessions, shopItems, students, taskSubmissions, transactions } from "../lib/server/db/schema.ts";
import { bulkCreateStudents, createClassWithTeacher, deleteStudent, roster, setFeature } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import { loginStudent, sessionUser } from "../lib/server/services/auth.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { buyItem, saveItem } from "../lib/server/services/shop.ts";
import { assignSeat, createSeats } from "../lib/server/services/life.ts";

const START = "2027-03-08";

test("계정 지우기: 이름이 맞을 때만, 우리 반만, 연결된 기록까지", async () => {
  const db = await openPglite();
  const one = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "1357", startDate: START });
  const two = await createClassWithTeacher(db, { classCode: "602", className: "6학년 2반", teacherName: "담임", pin: "1357", startDate: START });
  const made = await bulkCreateStudents(db, one.classId, [{ name: "가가", number: 1 }, { name: "테스트", number: 99 }]);
  assert.ok(made.ok);
  const [keep, gone] = made.issued;
  for (const s of [keep, gone]) {
    assert.ok((await chooseJob(db, s.studentId, "police")).ok);
    await finishOnboarding(db, s.studentId);
    await setFeature(db, one.classId, s.studentId, "wallet", true);
    await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: s.studentId, kind: "adjustment", cashDelta: 1000, memo: "시험" }));
  }
  const [task] = await tasksForJob(db, "police");
  // 가가의 기록과 테스트의 기록
  for (const s of [keep, gone]) assert.ok((await submitTask(db, s.studentId, { taskKey: task.key, summary: "복도를 살폈어요" }, START)).ok);
  assert.ok((await createSeats(db, one.classId, [{ label: "1줄 1번", kind: "standard" }])).ok);
  const [seat] = await db.select().from(seats);
  assert.ok((await assignSeat(db, one.classId, seat.id, gone.studentId)).ok);
  assert.ok((await saveItem(db, one.classId, null, { name: "사탕", icon: "🍬", description: "", price: 200, stock: 3, weeklyLimit: 0 })).ok);
  const [item] = await db.select().from(shopItems);
  assert.ok((await buyItem(db, gone.studentId, item.id, START)).ok);
  assert.equal((await db.select().from(shopItems))[0].stock, 2);
  const signed = await loginStudent(db, { classCode: "601", name: "테스트", pin: gone.pin });
  assert.ok(signed.ok);

  assert.equal((await deleteStudent(db, one.classId, gone.studentId, "테스")).ok, false, "이름이 다르면 지우지 않음");
  assert.equal((await deleteStudent(db, one.classId, gone.studentId, "")).ok, false);
  assert.equal((await deleteStudent(db, two.classId, gone.studentId, "테스트")).ok, false, "다른 반 선생님은 지울 수 없음");
  assert.equal((await roster(db, one.classId)).length, 2);

  assert.ok((await deleteStudent(db, one.classId, gone.studentId, " 테스트 ")).ok);
  assert.deepEqual((await roster(db, one.classId)).map((r) => r.name), ["가가"]);
  assert.equal((await db.select().from(credentials).where(eq(credentials.userId, gone.studentId))).length, 0);
  assert.equal((await db.select().from(sessions).where(eq(sessions.userId, gone.studentId))).length, 0);
  assert.equal(await sessionUser(db, signed.token), null, "로그인 중이던 기기도 끊김");
  assert.equal((await db.select().from(transactions).where(eq(transactions.studentId, gone.studentId))).length, 0);
  assert.equal((await db.select().from(seats))[0].occupantId, null, "자리는 빈자리로");
  assert.equal((await db.select().from(shopItems))[0].stock, 3, "안 받은 물건은 진열대로");

  // 다른 학생은 그대로
  const [left] = await db.select().from(students);
  assert.equal(left.id, keep.studentId); assert.equal(left.cash, 1000);
  assert.equal((await db.select().from(taskSubmissions)).length, 1);
  // 같은 번호로 다시 만들 수 있음
  const again = await bulkCreateStudents(db, one.classId, [{ name: "테스트", number: 99 }]);
  assert.ok(again.ok && again.issued.length === 1);
});
