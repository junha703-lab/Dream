// DB 연결. 접속 주소(url.ts)가 있으면 Supabase Postgres, 없으면 이 컴퓨터 안의 PGlite(개발용)를 쓴다.
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema.ts";
import { ensureCatalog } from "./catalog.ts";
import { appDbUrl } from "./url.ts";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** drizzle/ 폴더(SQL 마이그레이션)를 찾는다. 보통은 프로젝트 루트에서 실행되지만, 다른 폴더에서 띄워도 찾도록 한다. */
function findMigrations(): string {
  const candidates = [process.env.ODYSSEY_MIGRATIONS, path.join(process.cwd(), "drizzle")];
  // 번들러가 정적 자산으로 해석하지 않도록 경로를 문자열로 조립한다
  try { candidates.push(fileURLToPath(new URL(["..", "..", "..", "drizzle"].join("/"), import.meta.url))); } catch { /* 번들 환경 */ }
  return candidates.find((dir): dir is string => Boolean(dir && existsSync(path.join(dir, "meta", "_journal.json")))) ?? path.join(process.cwd(), "drizzle");
}
const MIGRATIONS = findMigrations();
export const PROJECT_ROOT = path.dirname(MIGRATIONS);

async function connectPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  // Supabase 트랜잭션 풀러(6543)는 prepared statement를 지원하지 않는다.
  const client = postgres(url, { prepare: false, max: 10, idle_timeout: 20 });
  return drizzle(client, { schema }) as unknown as Db;
}

/** PGlite DB를 열고 스키마·기본 목록을 맞춘다. dataDir이 없으면 메모리에서만 쓴다(테스트). */
export async function openPglite(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  if (dataDir) mkdirSync(path.dirname(dataDir), { recursive: true });
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS, migrationsTable: schema.MIGRATIONS_TABLE });
  await ensureCatalog(db as unknown as Db);
  return db as unknown as Db;
}

const globalForDb = globalThis as unknown as { __odysseyDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!globalForDb.__odysseyDb) {
    const url = appDbUrl();
    globalForDb.__odysseyDb = (url
      ? connectPostgres(url)
      : (async () => {
          if (process.env.NODE_ENV === "production" && !process.env.ALLOW_PGLITE) {
            throw new Error("DB 주소가 없어요. Vercel의 Supabase 연동을 확인하거나 DATABASE_URL을 넣어 주세요.");
          }
          const db = await openPglite(process.env.PGLITE_DIR ?? path.join(PROJECT_ROOT, ".data", "pglite"));
          const { seedDemo } = await import("./demo-seed.ts");
          await seedDemo(db);
          return db;
        })()
    ).catch((error) => { globalForDb.__odysseyDb = undefined; throw error; });
  }
  return globalForDb.__odysseyDb;
}
