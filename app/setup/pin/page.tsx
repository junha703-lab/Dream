// 선생님 PIN을 잊었을 때 새로 정하는 화면. Vercel 로그인으로 보호되는 미리보기에서만 열리고, 실제 사이트에서는 없는 페이지다.
import { notFound } from "next/navigation";
import { getDb } from "@/lib/server/db/client.ts";
import { teacherAccounts, teacherPinResetOpen } from "@/lib/server/services/setup.ts";
import { PinResetForm } from "./pin-reset-form.tsx";

export const dynamic = "force-dynamic";

export default async function TeacherPinResetPage() {
  if (!teacherPinResetOpen()) notFound();
  const accounts = await teacherAccounts(await getDb());
  if (!accounts.length) notFound();
  return (
    <main className="center-page">
      <div className="center-card">
        <div>
          <span className="eyebrow">선생님 전용</span>
          <h1>선생님 PIN을 새로 정해요.</h1>
        </div>
        <PinResetForm accounts={accounts} />
      </div>
    </main>
  );
}
