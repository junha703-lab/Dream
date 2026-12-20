import { requireFeature } from "@/lib/server/session.ts";
import { jobBoard } from "@/lib/server/services/life.ts";
import { COMPETENCIES, JOB_WORLDS, POSTING, won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { postingAction } from "../../actions.ts";

const competencyNames = (c: Record<string, number>) => COMPETENCIES.filter((x) => c[x.key]).map((x) => x.name);
const worldName = (key: string | null) => JOB_WORLDS.find((w) => w.key === key)?.name;
const STATUS = { working: { label: "수행 중", pill: "pill--sun" }, submitted: { label: "확인 기다리는 중", pill: "pill--gray" }, confirmed: { label: "완료", pill: "pill--leaf" } } as const;

export default async function JobsPage() {
  const gate = await requireFeature("job_board");
  if (gate.locked) return <LockedView feature="job_board" requirement={gate.requirement} />;
  const { db, student, voyage } = gate;
  const board = await jobBoard(db, student.id, student.classId);
  const closedDay = voyage.weekend ? "주말은 정박일이라 지원과 제출을 쉬어요." : voyage.phase !== "sailing" ? "항해 기간에만 지원할 수 있어요." : "";
  return (
    <>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">🧭 일자리 공고</span><h1 style={{ fontSize: 22 }}>다른 직업의 일에도 도전해 보세요</h1>
          <p className="muted">공고 일을 끝내고 선생님 확인을 받으면 보수를 받고, 새로운 역량이 쌓여요. 한 번에 {POSTING.maxActivePerStudent}개까지 맡을 수 있어요.</p></div></div>
        {closedDay ? <p className="notice notice--info">{closedDay}</p> : null}
      </section>

      {board.mine.length ? (
        <section className="card stack">
          <div><span className="eyebrow">내가 맡은 일</span><h2>맡은 공고 {board.mine.length}개</h2></div>
          {board.mine.map((p) => {
            const app = p.application!;
            const status = STATUS[app.status as keyof typeof STATUS] ?? STATUS.working;
            return (
              <article key={p.id} className="task-item">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{p.icon} {p.title}</strong>
                  <span className="row"><span className="money">{won(p.reward)}</span><span className={`pill ${status.pill}`}>{status.label}</span></span>
                </div>
                <p className="muted">{p.description}</p>
                {app.feedback && app.status === "working" ? <p className="notice notice--error">선생님: {app.feedback}</p> : null}
                {app.status === "working" ? (
                  <>
                    <ActionForm action={postingAction} className="stack">
                      <input type="hidden" name="op" value="submit" />
                      <input type="hidden" name="applicationId" value={app.id} />
                      <label className="field"><span>무엇을 했나요?</span><textarea className="textarea" name="summary" maxLength={300} required placeholder="한 일과 결과를 친구에게 설명하듯 적어 주세요." /></label>
                      <label className="field"><span>결과물 링크 (있으면)</span><input className="input" name="evidenceUrl" type="url" placeholder="https://" /></label>
                      <button className="btn" disabled={Boolean(closedDay)}>결과 제출하기</button>
                    </ActionForm>
                    <ActionForm action={postingAction} confirm="이 공고를 그만둘까요? 자리가 다른 친구에게 돌아가요.">
                      <input type="hidden" name="op" value="cancel" />
                      <input type="hidden" name="applicationId" value={app.id} />
                      <button className="btn btn--ghost btn--small">그만두기</button>
                    </ActionForm>
                  </>
                ) : app.status === "submitted" ? <p className="muted">제출한 내용: {app.summary}</p> : null}
              </article>
            );
          })}
        </section>
      ) : null}

      <section className="card stack">
        <div><span className="eyebrow">지금 모집 중</span><h2>열린 공고 {board.open.length}개</h2></div>
        {board.open.length ? (
          <div className="posting-grid">
            {board.open.map((p) => (
              <article key={p.id} className="task-item">
                <div className="row" style={{ justifyContent: "space-between" }}><strong>{p.icon} {p.title}</strong><span className="money">{won(p.reward)}</span></div>
                <p className="muted">{p.description}</p>
                <div className="row">{worldName(p.worldKey) ? <span className="pill pill--sun">{worldName(p.worldKey)}</span> : null}{competencyNames(p.competencies).map((n) => <span key={n} className="pill">{n}</span>)}<span className="pill pill--gray">남은 자리 {p.left}/{p.capacity}</span></div>
                <ActionForm action={postingAction}>
                  <input type="hidden" name="op" value="apply" />
                  <input type="hidden" name="postingId" value={p.id} />
                  <button className="btn btn--wide" disabled={Boolean(closedDay) || p.left <= 0 || board.activeCount >= POSTING.maxActivePerStudent}>
                    {p.left <= 0 ? "모집 끝" : board.activeCount >= POSTING.maxActivePerStudent ? "맡은 일을 먼저 끝내요" : "지원하기"}
                  </button>
                </ActionForm>
              </article>
            ))}
          </div>
        ) : <p className="muted">지금은 열린 공고가 없어요. 선생님이 새 공고를 열면 여기에 나와요.</p>}
      </section>
    </>
  );
}
