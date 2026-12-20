// 처음 한 번 학급과 담임 계정을 만드는 화면. 학급이 하나라도 있거나 실제 사이트면 없는 페이지로 처리한다.
import { notFound } from "next/navigation";
import { getDb } from "@/lib/server/db/client.ts";
import { firstSetupOpen } from "@/lib/server/services/setup.ts";
import { SetupForm } from "./setup-form.tsx";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (!(await firstSetupOpen(await getDb()))) notFound();
  return (
    <main className="center-page">
      <div className="center-card">
        <div>
          <span className="eyebrow">처음 한 번만</span>
          <h1>학급과 선생님 계정을 만들어요.</h1>
        </div>
        <SetupForm />
      </div>
    </main>
  );
}
