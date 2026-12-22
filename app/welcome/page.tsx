import { requireStudent } from "@/lib/server/session.ts";
import { jobChoices, tasksForJob } from "@/lib/server/services/student.ts";
import { finishOnboardingAction } from "../actions.ts";
import { JobChooser } from "./job-chooser.tsx";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const { db, student } = await requireStudent("welcome");
  if (!student.jobCode) {
    const choices = await jobChoices(db, student.classId);
    return (
      <main className="center-page">
        <div className="center-card center-card--wide">
          <ol className="steps" aria-label="처음 시작하기 1단계 중">{["PIN 만들기", "직업 고르기", "출항"].map((t, i) => <li key={t} className={i < 1 ? "done" : i === 1 ? "now" : ""}><b>{i < 1 ? "✓" : i + 1}</b>{t}</li>)}</ol>
          <div>
            <span className="eyebrow">FUTURE ODYSSEY에 온 것을 환영합니다</span>
            <h1>항해 동안 맡을 첫 직업을 골라 주세요</h1>
            <p className="muted">이 직업으로 4주 동안 일해요. 5주차 월요일에는 새 직업으로 바꿀 기회가 한 번 더 있어요.</p>
          </div>
          <JobChooser choices={choices} />
        </div>
      </main>
    );
  }
  const tasks = await tasksForJob(db, student.jobCode, student.classId);
  return (
    <main className="center-page">
      <div className="center-card">
        <ol className="steps" aria-label="처음 시작하기 2단계 중">{["PIN 만들기", "직업 고르기", "출항"].map((t, i) => <li key={t} className={i < 2 ? "done" : i === 2 ? "now" : ""}><b>{i < 2 ? "✓" : i + 1}</b>{t}</li>)}</ol>
        <div className="welcome-hero">
          <span className="eyebrow">FUTURE ODYSSEY에 온 것을 환영합니다</span>
          <span className="job-icon" aria-hidden="true">{student.jobIcon}</span>
          <h1>{student.name}님의 첫 직업은<br />{student.jobTitle}입니다</h1>
          <p className="muted">{student.jobDescription}</p>
        </div>
        {tasks[0] ? (
          <div className="job-detail">
            <strong>이런 일을 해요</strong>
            <ul>{tasks.map((t) => <li key={t.key}><b>{t.icon} {t.title}</b></li>)}</ul>
          </div>
        ) : null}
        <p className="notice notice--info">처음에는 작은 배 한 척으로 출발해요. 일하고 저축할수록 새로운 항로가 하나씩 열려요.</p>
        <form action={finishOnboardingAction}><button className="btn btn--wide btn--sun">나의 미래여정 시작</button></form>
      </div>
    </main>
  );
}
