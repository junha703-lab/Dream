import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite(개발용 Postgres)와 postgres 드라이버는 번들하지 않고 Node에서 바로 불러온다.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  // drizzle/ 폴더의 SQL은 개발용 PGlite가 시작할 때 읽는다.
  outputFileTracingIncludes: { "/**": ["./drizzle/**/*"] },
};

export default nextConfig;
