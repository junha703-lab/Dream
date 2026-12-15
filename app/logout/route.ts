// 세션이 쓸 수 없게 된 경우(계정 사용 중지 등) 쿠키를 지우고 처음 화면으로 보낸다.
import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db/client.ts";
import { endSession } from "@/lib/server/services/auth.ts";
import { SESSION_COOKIE } from "@/lib/server/session.ts";

export async function GET(request: Request) {
  const token = request.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  if (token) await endSession(await getDb(), decodeURIComponent(token));
  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.delete(SESSION_COOKIE);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
