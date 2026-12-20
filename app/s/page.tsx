import { studentGate } from "@/lib/server/session.ts";
import { mySubmissions, tasksForJob } from "@/lib/server/services/student.ts";
import { PROOF_MODE_LABEL } from "@/lib/server/db/catalog.ts";
import { growthStage, stageName } from "@/lib/odyssey/unlocks.ts";
import { koreanDate } from "@/lib/odyssey/calendar.ts";
import { GROWTH_STAGES, won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { Avatar } from "../_components/avatar.tsx";
import { TaskForm } from "../_components/task-form.tsx";

const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "확인 기다림", tone: "pill--sun" }, confirmed: { label: "확인 완료", tone: "pill--leaf" }, returned: { label: "다시 해 보기", tone: "pill--coral" },
};

export default async function TodayPage() {
  const { db, student, voyage, open, progress } = await studentGate();
  const tasks = await tasksForJob(db, student.jobCode);
  const subs = await mySubmissions(db, student.id, 8);
  const pendingKeys = new Set(subs.filter((s) => s.status === "pending").map((s) => s.taskKey));
  const stage = student.stageOverride ?? growthStage(open, progress.donations, progress.badgesEarned);
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const closed =
    voyage.phase === "before" ? "아직 출항 전이에요. 선생님이 항해를 시작하면 업무를 기록할 수 있어요." :
    voyage.phase === "finished" ? "40일 항해가 끝났어요. 수고했어요!" :
    voyage.weekend ? "오늘은 주말 정박일이에요. 업무는 학교에 오는 날 기록해요." : undefined;
  return (
    <>
      <section className="card hero-card">
        <Avatar hair={student.avatarHair} background={student.avatarBackground} icon={student.jobIcon} badgeIcon={badge?.icon} size={112} />
        <div className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">{koreanDate(voyage.date)} · 나의 기본직업</span>
          <h1 style={{ fontSize: 26 }}>{student.name}님은 오늘도 {student.jobTitle}</h1>
          <p className="muted">{student.jobDescription}</p>
          <div className="row">
            <span className="pill">성장단계 {stage}. {stageName(stage)}</span>
            {badge ? <span className="pill">{badge.icon} {badge.name}</span> : null}
            {open.has("wallet") ? <span className="pill pill--sun">현금 {won(student.cash)}</span> : null}
            {open.has("bank") ? <span className="pill pill--leaf">저축 {won(student.savings)}</span> : null}
          </div>
          <div className="stage-steps" aria-label={`성장단계 ${GROWTH_STAGES.length}단계 중 ${stage}단계`}>{GROWTH_STAGES.map((name, i) => <span key={name} className={i < stage ? "on" : ""} />)}</div>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-title"><div><span className="eyebrow">오늘의 기본직업 업무</span><h2>한 일을 기록해요</h2></div></div>
          <div className="task-list">
            {tasks.map((task, i) => (
              <details key={task.key} className="task-item" open={i === 0 && !pendingKeys.has(task.key)}>
                <summary>{task.title}{pendingKeys.has(task.key) ? " · 확인 기다리는 중" : ""}</summary>
                <p className="muted">{task.description}</p>
                <TaskForm taskKey={task.key} proofLabel={PROOF_MODE_LABEL[task.proofMode] ?? "한 일"} disabled={closed ?? (pendingKeys.has(task.key) ? "선생님이 확인하면 다시 기록할 수 있어요." : undefined)} />
              </details>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-title"><div><span className="eyebrow">나의 업무 기록</span><h2>최근 기록</h2></div></div>
          {subs.length ? (
            <div className="submission-list">
              {subs.map((s) => (
                <div key={s.id} className="submission">
                  <div><strong>{s.title}</strong><p className="muted">D{s.day} · {s.summary}</p>{s.feedback ? <p className="muted">💬 {s.feedback}</p> : null}</div>
                  <span className={`pill ${STATUS[s.status]?.tone ?? ""}`}>{STATUS[s.status]?.label ?? s.status}</span>
                </div>
              ))}
            </div>
          ) : <p className="muted">아직 기록이 없어요. 첫 업무를 기록하고 선생님께 확인받으면 첫 월급을 받아요!</p>}
        </section>
      </div>
    </>
  );
}
