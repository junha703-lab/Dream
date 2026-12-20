import assert from "node:assert/strict";
import test from "node:test";
import { openPglite } from "../lib/server/db/client.ts";
import { appDbUrl, cleanDbUrl, maySetupInBuild, setupDbUrl } from "../lib/server/db/url.ts";
import { loginTeacher } from "../lib/server/services/auth.ts";
import { createFirstClass, firstSetupOpen } from "../lib/server/services/setup.ts";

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
