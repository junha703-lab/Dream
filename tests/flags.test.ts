// 선생님 "학생 상황": 종류별(주거비·주급·자리·공동체 목표)로 묶고, 주차별로 나누고, 한 종류를 한꺼번에 확인함
import assert from "node:assert/strict";
import test from "node:test";
import { openPglite } from "../lib/server/db/client.ts";
import { teacherFlags } from "../lib/server/db/schema.ts";
import { flagSummary, flagWeek, groupFlags } from "../lib/odyssey/flags.ts";
import { bulkCreateStudents, createClassWithTeacher, openFlagGroups, resolveFlagsOfKind } from "../lib/server/services/teacher.ts";

const row = (kind: string, week: number | null, name: string | null, number: number | null) => ({
  id: `${kind}-${week}-${number}`, kind, message: `${name}: 메시지`, sourceKey: week ? `${kind}:${week}:x` : `goal:abc`, studentName: name, studentNumber: number, createdAt: new Date(),
});

test("종류별로 정해진 순서, 주차는 최근부터, 같은 주차는 번호 순", () => {
  assert.equal(flagWeek("rent_shortage:5:abc"), 5);
  assert.equal(flagWeek("goal:abc"), null);
  const groups = groupFlags([row("no_task", 4, "나", 3), row("rent_shortage", 4, "가", 2), row("no_task", 5, "다", 7), row("no_task", 5, "라", 1), row("goal_achieved", null, null, null), row("mystery", 2, "마", 4)]);
  assert.deepEqual(groups.map((g) => g.kind), ["rent_shortage", "no_task", "goal_achieved", "other"]);
  const pay = groups[1];
  assert.deepEqual(pay.weeks.map((w) => [w.week, w.items.map((i) => i.studentNumber)]), [[5, [1, 7]], [4, [3]]]);
  assert.equal(flagSummary(groups), "주거비 1 · 주급 3 · 공동체 1 · 기타 1");
});

test("학급 기록을 묶어 읽고, 한 종류만 한꺼번에 확인함(다른 반·다른 종류는 그대로)", async () => {
  const db = await openPglite();
  const { classId } = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "1357", startDate: "2027-03-08" });
  const other = await createClassWithTeacher(db, { classCode: "602", className: "6학년 2반", teacherName: "담임2", pin: "2468", startDate: "2027-03-08" });
  const made = await bulkCreateStudents(db, classId, [{ name: "가나", number: 1 }, { name: "다라", number: 2 }]);
  assert.ok(made.ok);
  const [a, b] = made.issued.map((s) => s.studentId);
  await db.insert(teacherFlags).values([
    { classId, studentId: a, kind: "rent_shortage", message: "가나: 3주차 주거비", sourceKey: `rent_shortage:3:${a}` },
    { classId, studentId: b, kind: "no_task", message: "다라: 3주차 주급", sourceKey: `no_task:3:${b}` },
    { classId, studentId: a, kind: "no_task", message: "가나: 2주차 주급", sourceKey: `no_task:2:${a}` },
    { classId: other.classId, kind: "no_task", message: "다른 반", sourceKey: "no_task:3:other" },
  ]);
  let groups = await openFlagGroups(db, classId);
  assert.deepEqual(groups.map((g) => [g.kind, g.items.length]), [["rent_shortage", 1], ["no_task", 2]]);
  assert.equal(groups[1].weeks[0].items[0].studentName, "다라");
  assert.equal(await resolveFlagsOfKind(db, classId, "no_task"), 2);
  groups = await openFlagGroups(db, classId);
  assert.deepEqual(groups.map((g) => g.kind), ["rent_shortage"], "주급만 확인됨");
  assert.equal((await openFlagGroups(db, other.classId))[0].items.length, 1, "다른 반 기록은 그대로");
});
