import { requireStudent } from "@/lib/server/session.ts";
import { PinForm } from "./pin-form.tsx";

export const dynamic = "force-dynamic";

export default async function PinPage() {
  const { student } = await requireStudent("pin");
  return (
    <main className="center-page">
      <div className="center-card">
        <ol className="steps" aria-label="처음 시작하기 3단계 중">{["PIN 만들기", "직업 고르기", "출항"].map((t, i) => <li key={t} className={i === 0 ? "now" : ""}><b>{i + 1}</b>{t}</li>)}</ol>
        <div>
          <span className="eyebrow">{student.name}님, 반가워요 👋</span>
          <h1>나만의 비밀번호를 만들어 주세요.</h1>
        </div>
        <PinForm />
      </div>
    </main>
  );
}
