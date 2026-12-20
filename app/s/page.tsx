import { studentGate } from "@/lib/server/session.ts";
import { classmates, mySubmissions, tasksForJob } from "@/lib/server/services/student.ts";
import { PROOF_MODE_LABEL } from "@/lib/server/db/catalog.ts";
import { growthStage, stageName } from "@/lib/odyssey/unlocks.ts";
import { koreanDate } from "@/lib/odyssey/calendar.ts";
import { GROWTH_STAGES, won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { Avatar } from "../_components/avatar.tsx";
import { ActionForm } from "../_components/action-form.tsx";
import { friendReviewAction, reflectionAction } from "../actions.ts";
import { myReflections, peerQueue } from "@/lib/server/services/journey.ts";
import { REFLECTION, weeklyQuestion } from "@/lib/odyssey/journey.ts";
import { TaskForm } from "../_components/task-form.tsx";

const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "확인 기다림", tone: "pill--sun" }, confirmed: { label: "확인 완료", tone: "pill--leaf" }, returned: { label: "다시 해 보기", tone: "pill--coral" },
};

export default async function TodayPage() {
  const { db, student, voyage, open, progress } = await studentGate();
  const tasks = await tasksForJob(db, student.jobCode);
  const subs = await mySubmissions(db, student.id, 8);
  const friends = tasks.some((t) => t.proofMode === "peer") ? await classmates(db, student.id, student.classId) : [];
  const requests = await peerQueue(db, student.id);
  const thought = (await myReflections(db, student.id)).find((r) => r.week === voyage.week)?.body ?? "";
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

      {requests.length ? (
        <section className="card stack">
          <div><span className="eyebrow">🙋 친구의 확인 요청</span><h2 style={{ fontSize: 19 }}>함께한 일이 맞는지 확인해 주세요</h2><p className="muted">실제로 함께했고 적은 내용이 맞을 때만 확인해요. 확인한 기록은 선생님도 볼 수 있어요.</p></div>
          {requests.map((r) => (
            <ActionForm key={r.id} action={friendReviewAction} className="task-item stack">
              <input type="hidden" name="submissionId" value={r.id} />
              <div><strong>{r.name} · {r.title}</strong><p>{r.summary}</p></div>
              <div className="row">
                <button className="btn btn--small" name="decision" value="confirm">맞아요, 확인하기</button>
                <input className="input" name="feedback" maxLength={100} placeholder="다시 할 점 (돌려보낼 때)" aria-label="다시 할 점" style={{ maxWidth: 240 }} />
                <button className="btn btn--ghost btn--small" name="decision" value="return">돌려보내기</button>
              </div>
            </ActionForm>
          ))}
        </section>
      ) : null}

      <div className="grid-2">
        <section className="card">
          <div className="card-title"><div><span className="eyebrow">오늘의 기본직업 업무</span><h2>한 일을 기록해요</h2></div></div>
          <div className="task-list">
            {tasks.map((task, i) => (
              <details key={task.key} className="task-item" open={i === 0 && !pendingKeys.has(task.key)}>
                <summary>{task.title}{pendingKeys.has(task.key) ? " · 확인 기다리는 중" : ""}</summary>
                <p className="muted">{task.description}</p>
                <TaskForm taskKey={task.key} proofLabel={PROOF_MODE_LABEL[task.proofMode] ?? "한 일"} disabled={closed ?? (pendingKeys.has(task.key) ? "확인이 끝나면 다시 기록할 수 있어요." : undefined)} friends={task.proofMode === "peer" ? friends : undefined} />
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
                  <span className={`pill ${STATUS[s.status]?.tone ?? ""}`}>{s.status === "pending" && s.friendName ? `${s.friendName} 확인 기다림` : STATUS[s.status]?.label ?? s.status}</span>
                </div>
              ))}
            </div>
          ) : <p className="muted">아직 기록이 없어요. 첫 업무를 기록하고 선생님께 확인받으면 첫 월급을 받아요!</p>}
        </section>
      </div>
      {voyage.phase === "sailing" ? (
        <section className="card stack">
          <div><span className="eyebrow">💡 이번 주 생각 · {voyage.week}주차</span><h2 style={{ fontSize: 19 }}>{weeklyQuestion(voyage.week)}</h2>
            <p className="muted">{voyage.week === 6 ? "이 문장은 수료 카드에 들어가요. 카드는 친구들도 볼 수 있어요." : "나와 선생님만 볼 수 있어요. 이번 주가 끝날 때까지 고칠 수 있어요."}</p></div>
          <ActionForm action={reflectionAction} className="stack">
            <textarea key={voyage.week} className="textarea" name="body" minLength={REFLECTION.min} maxLength={REFLECTION.max} required defaultValue={thought} aria-label="이번 주 생각" placeholder="떠오르는 대로 짧게 적어도 좋아요." />
            <div><button className="btn">{thought ? "고쳐서 저장" : "생각 남기기"}</button></div>
          </ActionForm>
        </section>
      ) : null}
    </>
  );
}
