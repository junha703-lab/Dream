// DB 접속 주소를 고른다. 직접 넣은 DATABASE_URL이 먼저이고, 없으면 Vercel의 Supabase 연동이 넣어 준 값을 쓴다.
type Env = Record<string, string | undefined>;

/** 드라이버는 모르는 주소 옵션(연동이 붙이는 supa=… 등)을 DB로 보내 접속이 거절될 수 있으므로 sslmode만 남긴다. */
export function cleanDbUrl(raw: string): string {
  const url = new URL(raw);
  for (const key of [...url.searchParams.keys()]) if (key !== "sslmode") url.searchParams.delete(key);
  return url.toString();
}

/** 앱용: 트랜잭션 풀러(6543) */
export function appDbUrl(env: Env = process.env): string | undefined {
  const raw = env.DATABASE_URL || env.POSTGRES_URL;
  return raw ? cleanDbUrl(raw) : undefined;
}

/** 표를 만드는 준비 작업용: 세션 풀러(5432) */
export function setupDbUrl(env: Env = process.env): string | undefined {
  const raw = env.DATABASE_URL || env.POSTGRES_URL_NON_POOLING || env.POSTGRES_URL;
  return raw ? cleanDbUrl(raw) : undefined;
}

/** 배포 중 DB 준비는 정해진 브랜치에서만 한다. 다른 실험 브랜치가 운영 DB의 표를 바꾸지 못하게 막는다. */
const SETUP_BRANCHES = ["main", "rebuild/40-day"];
export function maySetupInBuild(env: Env = process.env): boolean {
  return SETUP_BRANCHES.includes(env.VERCEL_GIT_COMMIT_REF ?? "");
}
