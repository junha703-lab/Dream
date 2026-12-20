// 새 앱의 표는 예전 앱(public)과 섞이지 않게 odyssey 스키마에만 만들고, 모두 RLS를 켠다.
import assert from "node:assert/strict";
import test from "node:test";
import { sql } from "drizzle-orm";
import { openPglite } from "../lib/server/db/client.ts";

test("모든 표가 odyssey 스키마에 있고 RLS가 켜져 있다", async () => {
  const db = await openPglite();
  const result = await db.execute(sql`select n.nspname as place, c.relname as name, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public', 'odyssey')`);
  const rows = (result as unknown as { rows: { place: string; name: string; rls: boolean }[] }).rows;
  assert.ok(rows.length >= 26);
  assert.deepEqual(rows.filter((r) => r.place !== "odyssey" || !r.rls), []);
});
