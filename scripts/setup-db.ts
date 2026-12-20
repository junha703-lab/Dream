// 운영 DB(Supabase) 준비: 마이그레이션 적용 → 직업·업무 목록 채우기 → (처음 한 번) 학급과 담임 계정 만들기.
// 새 앱의 표는 모두 odyssey 스키마에 만든다. 예전 앱이 쓰는 public의 표는 읽지도 바꾸지도 않는다.
// 사용법(PowerShell):
//   $env:DATABASE_URL = "postgresql://..."   # Supabase의 Session pooler(5432) 주소를 권장
//   node scripts/setup-db.ts                                   # 마이그레이션과 목록만
//   node scripts/setup-db.ts 603 "6학년 3반" 담임 13572468     # 학급코드 학급이름 선생님이름 선생님PIN(4~8자리)
//   node scripts/setup-db.ts --build                           # Vercel 배포 중: 정해진 브랜치에서만 준비하고, 아니면 건너뛴다
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { eq } from "drizzle-orm";
import * as schema from "../lib/server/db/schema.ts";
import { ensureCatalog } from "../lib/server/db/catalog.ts";
import { createClassWithTeacher } from "../lib/server/services/teacher.ts";
import type { Db } from "../lib/server/db/client.ts";
import { maySetupInBuild, setupDbUrl } from "../lib/server/db/url.ts";

const inBuild = process.argv[2] === "--build";
const url = setupDbUrl();
if (inBuild && (!url || !maySetupInBuild())) {
  console.log(`- DB 준비를 건너뜁니다: ${url ? `이 브랜치(${process.env.VERCEL_GIT_COMMIT_REF ?? "알 수 없음"})에서는 하지 않아요.` : "DB 주소가 없어요."}`);
  process.exit(0);
}
if (!url) {
  console.error("DATABASE_URL 환경변수가 필요해요.");
  process.exit(1);
}

const client = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });
try {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)), migrationsTable: schema.MIGRATIONS_TABLE });
  console.log("✓ 마이그레이션 적용");
  await ensureCatalog(db as unknown as Db);
  console.log("✓ 직업 세계·직업·기본업무 목록");

  const [classCode, className, teacherName, pin] = inBuild ? [] : process.argv.slice(2);
  if (classCode) {
    if (!className || !teacherName || !/^\d{4,8}$/.test(pin ?? "")) {
      throw new Error("학급을 만들려면: 학급코드 학급이름 선생님이름 선생님PIN(4~8자리 숫자)");
    }
    const existing = await db.select().from(schema.classrooms).where(eq(schema.classrooms.classCode, classCode));
    if (existing.length) {
      console.log(`- 학급코드 ${classCode}은(는) 이미 있어요. 건너뜁니다.`);
    } else {
      await createClassWithTeacher(db as unknown as Db, { classCode, className, teacherName, pin });
      console.log(`✓ 학급 ${className}(${classCode})과 ${teacherName} 선생님 계정`);
    }
  }
} finally {
  await client.end();
}
