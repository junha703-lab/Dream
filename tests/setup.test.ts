import assert from "node:assert/strict";
import test from "node:test";
import { openPglite } from "../lib/server/db/client.ts";
import { appDbUrl, cleanDbUrl, maySetupInBuild, setupDbUrl } from "../lib/server/db/url.ts";
import { loginStudent, loginTeacher, sessionUser } from "../lib/server/services/auth.ts";
import { createFirstClass, firstSetupOpen, resetTeacherPin, teacherAccounts, teacherPinResetOpen } from "../lib/server/services/setup.ts";
import { bulkCreateStudents, createClassWithTeacher } from "../lib/server/services/teacher.ts";

const preview = { VERCEL_ENV: "preview", NODE_ENV: "production" };
const input = { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "246810", confirm: "246810" };

test("연동이 넣어 준 주소를 고르고 모르는 옵션을 뺀다", () => {
  const pooled = "postgres://u.x:p%40w@h.test:6543/postgres?sslmode=require&supa=base-pooler.x";
  assert.equal(cleanDbUrl(pooled), "postgres://u.x:p%40w@h.test:6543/postgres?sslmode=require");
  const env = { POSTGRES_URL: pooled, POSTGRES_URL_NON_POOLING: "postgres://u:p@h.test:5432/postgres" };
  assert.match(appDbUrl(env)!, /:6543/);
  assert.match(setupDbUrl(env)!, /:5432/);
  assert.match(appDbUrl({ ...env, DATABASE_URL: "postgres://u:p@own.test/db" })!, /own\.test/);
  assert.equal(appDbUrl({}), undefined);
});

test("배포 중 DB 준비는 정해진 브랜치에서만 한다", () => {
  assert.equal(maySetupInBuild({ VERCEL_GIT_COMMIT_REF: "rebuild/40-day" }), true);
  assert.equal(maySetupInBuild({ VERCEL_GIT_COMMIT_REF: "experiment" }), false);
  assert.equal(maySetupInBuild({}), false);
});

test("첫 학급은 미리보기에서 한 번만 만들 수 있다", async () => {
  const db = await openPglite();
  for (const closed of [{ VERCEL_ENV: "production" }, { NODE_ENV: "production" }]) {
    assert.equal(await firstSetupOpen(db, closed), false);
    assert.equal((await createFirstClass(db, input, closed)).ok, false);
  }
  assert.equal((await createFirstClass(db, { ...input, confirm: "1111" }, preview)).ok, false);
  assert.equal((await createFirstClass(db, { ...input, pin: "12", confirm: "12" }, preview)).ok, false);
  const twice = await Promise.all([createFirstClass(db, input, preview), createFirstClass(db, { ...input, classCode: "604" }, preview)]);
  assert.equal(twice.filter((r) => r.ok).length, 1);
  assert.equal(await firstSetupOpen(db, preview), false);
  assert.equal((await loginTeacher(db, { classCode: twice[0].ok ? "603" : "604", name: "담임", pin: "246810" })).ok, true);
});

test("선생님 PIN 재설정: 실제 사이트에서는 막히고, 미리보기에서는 그 선생님 PIN만 바뀐다", async () => {
  const db = await openPglite();
  const mine = await createClassWithTeacher(db, { classCode: "601", className: "6학년 1반", teacherName: "담임", pin: "246810" });
  await createClassWithTeacher(db, { classCode: "602", className: "6학년 2반", teacherName: "담임", pin: "135791" });
  const made = await bulkCreateStudents(db, mine.classId, [{ name: "가나", number: 1 }]);
  assert.ok(made.ok);
  const login = (classCode: string, pin: string) => loginTeacher(db, { classCode, name: "담임", pin });
  const before = await login("601", "246810");
  assert.ok(before.ok);
  const next = { teacherId: mine.teacherId, pin: "803142", confirm: "803142" };

  for (const closed of [{ VERCEL_ENV: "production" }, { NODE_ENV: "production" }]) {
    assert.equal(teacherPinResetOpen(closed), false);
    assert.deepEqual(await teacherAccounts(db, closed), []);
    assert.equal((await resetTeacherPin(db, next, closed)).ok, false);
  }
  for (const bad of [{ pin: "12", confirm: "12" }, { confirm: "803143" }, { pin: "1111", confirm: "1111" }, { pin: "123456", confirm: "123456" }, { teacherId: made.issued[0].studentId }, { teacherId: "" }]) {
    assert.equal((await resetTeacherPin(db, { ...next, ...bad }, preview)).ok, false);
  }
  assert.ok(await sessionUser(db, before.token), "실패한 시도는 아무것도 바꾸지 않는다");

  for (let i = 0; i < 5; i += 1) await login("601", "000000");
  const locked = await login("601", "246810");
  assert.equal(locked.ok ? "" : locked.code, "LOCKED");
  assert.equal((await resetTeacherPin(db, next, preview)).ok, true);
  assert.equal(await sessionUser(db, before.token), null, "예전 로그인은 끝난다");
  assert.equal((await login("601", "803142")).ok, true, "잠금도 풀린다");
  assert.equal((await login("601", "246810")).ok, false);
  assert.equal((await login("602", "135791")).ok, true, "다른 반 선생님은 그대로");
  assert.equal((await loginStudent(db, { classCode: "601", name: "가나", pin: "6101" })).ok, true, "학생은 그대로");
});
