import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { postingTemplateList } from "@/lib/server/services/journey.ts";
import { classPostings, postingAudience } from "@/lib/server/services/life.ts";
import { COMPETENCIES, JOB_WORLDS, POSTING, POSTING_TEMPLATES, won } from "@/lib/odyssey/config.ts";
import { koreanDate } from "@/lib/odyssey/calendar.ts";
import { postingDrafts } from "@/lib/server/services/drafts.ts";
import { createPostingAction, postingStatusAction, sendPostingsAction, templateAction } from "../../actions.ts";
import { TargetPicker } from "../../_components/target-picker.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { Icon } from "../../_components/icon.tsx";

const APP_LABEL: Record<string, string> = { working: "수행 중", submitted: "확인 대기", confirmed: "완료" };

export default async function TeacherJobsPage({ searchParams }: { searchParams: Promise<{ draw?: string }> }) {
  const { db, teacher, today } = await requireTeacher();
  const draw = Math.max(0, Math.min(999, Math.floor(Number((await searchParams).draw)) || 0));
  const [board, list, templates, audience] = await Promise.all([postingDrafts(db, teacher.classId, today, draw), classPostings(db, teacher.classId, today), postingTemplateList(db, teacher.classId), postingAudience(db, teacher.classId)]);
  const competencyNames = (c: Record<string, number>) => COMPETENCIES.filter((x) => c[x.key]).map((x) => x.name).join(" · ");
  const worldName = (key: string | null) => JOB_WORLDS.find((w) => w.key === key)?.name;
  const opened = list.filter((p) => p.today && p.status === "open").sort((a, b) => Number(b.left > 0) - Number(a.left > 0));
  const current = list.filter((p) => p.today);
  const past = list.filter((p) => !p.today);
  const seatsLeft = opened.reduce((sum, p) => sum + p.left, 0);
  return (
    <>
      {opened.length ? (
        <section className="card stack" id="seats-left">
          <div className="card-title"><div><span className="eyebrow">지금 모집 중 · 공고 {opened.length}개</span><h1 style={{ fontSize: 22 }}>{seatsLeft ? `${seatsLeft}자리 남았어요` : "모든 자리가 찼어요"}</h1></div></div>
          <ul className="slot-list">
            {opened.map((p) => (
              <li key={p.id} className={p.left ? "" : "is-full"}>
                <span className="slot-icon" aria-hidden="true">{p.icon}</span>
                <span className="slot-name"><strong>{p.title}{p.job ? <> <span className="job-tag">{p.job}</span></> : null}</strong>{p.targetNames.length ? <small>🎯 {p.targetNames.join(", ")}에게만</small> : null}<small>{p.applicants.length ? p.applicants.map((a) => a.tester ? `${a.name} 🧪` : a.name).join(", ") : "아직 맡은 사람이 없어요"}</small></span>
                <span className="slot-dots" aria-hidden="true">{Array.from({ length: p.capacity }, (_, i) => <i key={i} className={i < p.capacity - p.left ? "on" : ""} />)}</span>
                <b className="slot-count">{p.left ? `${p.left}자리` : "다 참"}</b>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card stack" id="drafts">
        <div className="card-title"><div><span className="eyebrow"><Icon name="compass" size={16} /> 오늘의 공고</span><h1 style={{ fontSize: 22 }}>{board.sentToday ? `오늘 공고 ${board.sentToday}개를 보냈어요` : "이 공고를 보낼까요?"}</h1>
          <p className="muted">직업마다 업무 하나씩 무작위로 뽑았어요. 보내기 전에는 학생에게 보이지 않아요. 공고는 올린 날에만 보이고, 하루가 지나면 맡은 공고까지 학생 화면에서 사라져요.</p></div>
          {board.schoolDay ? <Link className="btn btn--ghost btn--small" href={`/t/jobs?draw=${draw + 1}`} scroll={false} prefetch={false} style={{ whiteSpace: "nowrap", flex: "none" }}>🎲 다시 뽑기</Link> : null}</div>
        {!board.schoolDay ? <p className="notice notice--info">공고는 항해 기간의 학교 오는 날에 보내요.</p> : (
          <>
            {board.readers ? null : <p className="notice notice--info">아직 공고 메뉴가 열린 학생이 없어요. 업무를 3번 확인받은 학생부터 볼 수 있어요.</p>}
            <ActionForm key={`${today}-${draw}-${board.sentToday}`} action={sendPostingsAction} className="stack">
              <div className="posting-grid">
                {board.drafts.map((d) => (
                  <label key={d.key} className="task-item draft" aria-label={`${d.title} 보내기`}>
                    <input type="checkbox" name="task" value={d.key} defaultChecked={!board.sentToday} />
                    <span><strong>{d.icon} {d.title} <span className="job-tag">{d.jobTitle}</span></strong><small className="muted">{d.capacity}명</small><span className="muted">{d.description}</span></span>
                  </label>
                ))}
              </div>
              <TargetPicker students={audience} />
              <div className="row">
                <label className="row"><span>보수</span><select className="select" name="reward" defaultValue={POSTING.rewards[0]} style={{ width: 120 }}>{POSTING.rewards.map((n) => <option key={n} value={n}>{n}꿈</option>)}</select></label>
                <button className="btn">{board.sentToday ? "고른 공고 더 보내기" : "확인하고 보내기"}</button>
              </div>
            </ActionForm>
          </>
        )}
      </section>

      <section className="card">
        <div className="card-title"><div><span className="eyebrow"><Icon name="compass" size={16} /> 일자리 공고</span><h1 style={{ fontSize: 22 }}>다른 직업의 일을 공고로 열어요</h1>
          <p className="muted">학생은 기본업무를 3번 확인받으면 바로 공고를 볼 수 있어요. 학생이 결과를 제출하면 <Link href="/t/review">업무 확인</Link>에서 확인하고, 확인하면 보수가 바로 들어가요.</p></div></div>
        <div className="stack">
          {templates.length ? (
            <>
              <strong>내 템플릿</strong>
              <div className="posting-grid">
                {templates.map((t) => (
                  <ActionForm key={t.id} action={templateAction} className="task-item">
                    <input type="hidden" name="id" value={t.id} />
                    <div className="row" style={{ justifyContent: "space-between" }}><strong>{t.icon} {t.title}</strong><span className="money">{won(t.reward)}</span></div>
                    <p className="muted">{t.description}</p>
                    <small className="muted">{t.capacity}명 · {worldName(t.worldKey)} · {competencyNames(t.competencies)}</small>
                    <TargetPicker students={audience} />
                    <div className="row"><button className="btn btn--ghost btn--small" name="op" value="open">이 공고 열기</button><button className="btn btn--ghost btn--small" name="op" value="delete" aria-label={`${t.title} 템플릿 지우기`}>지우기</button></div>
                  </ActionForm>
                ))}
              </div>
            </>
          ) : null}
          <strong>예시로 바로 열기</strong>
          <div className="posting-grid">
            {POSTING_TEMPLATES.map((t, i) => (
              <ActionForm key={t.title} action={createPostingAction} className="task-item">
                <input type="hidden" name="template" value={i} />
                <div className="row" style={{ justifyContent: "space-between" }}><strong>{t.icon} {t.title}</strong><span className="money">{won(t.reward)}</span></div>
                <p className="muted">{t.description}</p>
                <small className="muted">{t.capacity}명 · {worldName(t.worldKey)} · {competencyNames(t.competencies)}</small>
                <TargetPicker students={audience} />
                <button className="btn btn--ghost btn--small">이 공고 열기</button>
              </ActionForm>
            ))}
          </div>
        </div>
      </section>

      <section className="card stack">
        <div><span className="eyebrow">직접 만들기</span><h2 style={{ fontSize: 19 }}>새 공고</h2></div>
        <ActionForm action={createPostingAction} className="stack">
          <input type="hidden" name="template" value="" />
          <div className="row">
            <label className="field" style={{ width: 80 }}><span>아이콘</span><input className="input" name="icon" defaultValue="🧭" maxLength={4} /></label>
            <label className="field" style={{ flex: 1, minWidth: 220 }}><span>공고 이름</span><input className="input" name="title" maxLength={40} required placeholder="예: 체육대회 응원 도구 만들기" /></label>
          </div>
          <label className="field"><span>할 일 설명</span><textarea className="textarea" name="description" maxLength={300} required placeholder="무엇을, 어떻게 하면 완료인지 적어 주세요." /></label>
          <div className="row">
            <label className="field" style={{ width: 230 }}><span>보수(꿈)</span><select className="select" name="reward" defaultValue={200}>{POSTING.rewards.map((n) => <option key={n} value={n}>{n}꿈 · {n === 150 ? "가벼운 일" : n === 200 ? "보통 일" : "준비가 필요한 일"}</option>)}</select></label>
            <label className="field" style={{ width: 120 }}><span>모집 인원</span><input className="input" type="number" name="capacity" min={1} max={POSTING.maxCapacity} defaultValue={2} required /></label>
            <label className="field" style={{ flex: 1, minWidth: 220 }}><span>직업 세계</span><select className="select" name="worldKey" required defaultValue=""><option value="" disabled>어떤 종류의 일인가요?</option>{JOB_WORLDS.map((w) => <option key={w.key} value={w.key}>{w.name}</option>)}</select></label>
          </div>
          <fieldset className="field" style={{ border: 0, padding: 0 }}>
            <span>기를 수 있는 역량 (1~2개 권장)</span>
            <div className="row">{COMPETENCIES.map((c) => <label key={c.key} className="pill pill--gray"><input type="checkbox" name="competency" value={c.key} /> {c.name}</label>)}</div>
          </fieldset>
          <TargetPicker students={audience} />
          <label className="row"><input type="checkbox" name="saveTemplate" value="1" /> 다음에도 쓰게 템플릿으로 저장 (같은 이름이면 새 내용으로 바뀌어요)</label>
          <button className="btn">공고 열기</button>
        </ActionForm>
      </section>

      <section className="card stack">
        <div><span className="eyebrow">우리 반 공고</span><h2>오늘 공고 {current.length}개</h2></div>
        {current.length ? current.map((p) => (
          <article key={p.id} className="task-item">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{p.icon} {p.title}{p.job ? <> <span className="job-tag">{p.job}</span></> : null} <span className={`pill ${p.status === "open" ? "pill--leaf" : "pill--gray"}`}>{p.status === "open" ? "모집 중" : "마감"}</span></strong>
              <span className="row"><span className="money">{won(p.reward)}</span><span className="pill pill--gray">{p.applicants.length}/{p.capacity}명</span></span>
            </div>
            <p className="muted">{p.description}{worldName(p.worldKey) && worldName(p.worldKey) !== p.job ? ` · ${worldName(p.worldKey)}` : ""}</p>
            {p.targetNames.length ? <span className="pill pill--sun">🎯 {p.targetNames.join(", ")}</span> : null}
            {p.applicants.length ? <div className="row">{p.applicants.map((a) => <span key={`${a.number}-${a.name}`} className="pill">{a.number}. {a.name} · {APP_LABEL[a.status] ?? a.status}</span>)}</div> : null}
            <ActionForm action={postingStatusAction} inline>
              <input type="hidden" name="postingId" value={p.id} />
              <input type="hidden" name="status" value={p.status === "open" ? "closed" : "open"} />
              <button className="btn btn--ghost btn--small">{p.status === "open" ? "마감하기" : "다시 열기"}</button>
            </ActionForm>{" "}
            {p.worldKey && !templates.some((t) => t.title === p.title) ? <ActionForm action={templateAction} inline><input type="hidden" name="id" value={p.id} /><button className="btn btn--ghost btn--small" name="op" value="save">템플릿으로 저장</button></ActionForm> : null}
          </article>
        )) : <p className="muted">오늘 올린 공고가 없어요.</p>}
        {past.length ? (
          <details>
            <summary>지난 공고 {past.length}개 보기 <span className="muted">(학생에게는 보이지 않아요)</span></summary>
            <div className="stack" style={{ marginTop: 12 }}>
              {past.map((p) => (
                <article key={p.id} className="task-item">
                  <div className="row" style={{ justifyContent: "space-between" }}><strong>{p.icon} {p.title}{p.job ? <> <span className="job-tag">{p.job}</span></> : null}</strong><span className="pill pill--gray">{koreanDate(p.day)}</span></div>
                  {p.targetNames.length ? <span className="pill pill--sun">🎯 {p.targetNames.join(", ")}</span> : null}
                  {p.applicants.length ? <div className="row">{p.applicants.map((a) => <span key={`${a.number}-${a.name}`} className="pill">{a.number}. {a.name} · {a.status === "working" ? "끝내지 못함" : APP_LABEL[a.status] ?? a.status}</span>)}</div> : <small className="muted">맡은 학생 없음</small>}
                  {p.worldKey && !templates.some((t) => t.title === p.title) ? <ActionForm action={templateAction} inline><input type="hidden" name="id" value={p.id} /><button className="btn btn--ghost btn--small" name="op" value="save">템플릿으로 저장</button></ActionForm> : null}
                </article>
              ))}
            </div>
          </details>
        ) : null}
      </section>
    </>
  );
}
