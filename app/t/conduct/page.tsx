import { requireTeacher } from "@/lib/server/session.ts";
import { conductBoard } from "@/lib/server/services/conduct.ts";
import { CONDUCT, CONDUCT_STEPS } from "@/lib/odyssey/conduct.ts";
import { MONEY_KIND_LABEL } from "@/lib/server/services/money.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { endTimeoutAction, safeWeekBonusAction } from "../../actions.ts";
import { ConductForm } from "./conduct-form.tsx";

export default async function ConductPage() {
  const { db, teacher, today } = await requireTeacher();
  const board = await conductBoard(db, teacher.classId, today);
  return (
    <>
      <section className="card conduct-hero">
        <span className="eyebrow">생활 규칙</span>
        <h1>벌보다 회복이 먼저예요</h1>
        <p className="muted">같은 주에 반복될 때만 단계가 올라가요. 기록은 그 학생과 선생님만 봐요.</p>
        <ol className="step-path">
          {CONDUCT_STEPS.map((s) => (
            <li key={s.step} className={`step-node step-node--${s.step}`}>
              <span className="step-dot">{s.step}</span>
              <div><strong>{s.title}</strong> <small className="muted">· {s.when}</small><p>{s.what}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid-2">
        <section className="card stack">
          <div><span className="eyebrow">새 기록</span><h2>생활 기록 남기기</h2></div>
          <ConductForm people={board.people} emptySeats={board.emptySeats} />
        </section>
        <div className="stack">
          <section className="card stack quest-card">
            <div><span className="eyebrow">{board.week}주차 함께 목표</span><h2>🛡️ 안전한 한 주</h2></div>
            <p>이번 주 생활 기록 <strong>{board.weekRecords}건</strong></p>
            <p className="muted">한 주 동안 위험한 일이 없었다면 반 전체에게 {CONDUCT.safeWeekBonus}꿈씩 줘요. 기록이 있어도 선생님이 판단해서 줄 수 있어요.</p>
            {board.bonusGiven ? <p className="notice notice--ok">이번 주 보너스를 이미 줬어요.</p> : (
              <ActionForm action={safeWeekBonusAction} confirm={`반 전체에게 ${CONDUCT.safeWeekBonus}꿈씩 줄까요? 한 주에 한 번만 줄 수 있어요.`}>
                <button className="btn">🎉 반 전체에 보너스 주기</button>
              </ActionForm>
            )}
          </section>
          <section className="card stack">
            <div><span className="eyebrow">선생님 옆자리</span><h2>지금 옮겨 앉은 학생</h2></div>
            {board.timeouts.length ? board.timeouts.map((t) => (
              <div key={t.studentId} className="list-row">
                <span><strong>{t.name}</strong> · 지금 {t.now} · 원래 자리 {t.original}(비워 둠)</span>
                <ActionForm action={endTimeoutAction} inline>
                  <input type="hidden" name="studentId" value={t.studentId} />
                  <button className="btn btn--small btn--ghost">지금 돌려보내기</button>
                </ActionForm>
              </div>
            )) : <p className="muted">없어요. 주급날 정산 때 자동으로 원래 자리로 돌아가요.</p>}
          </section>
        </div>
      </div>

      <section className="card stack">
        <div><span className="eyebrow">최근 기록</span><h2>생활 기록</h2></div>
        {board.recent.length ? board.recent.map((r) => (
          <div key={r.id} className="list-row">
            <span><strong>{r.number}. {r.name}</strong> · {r.memo}</span>
            <span className={`pill ${r.kind === "fine" ? "pill--warn" : "pill--gray"}`}>{MONEY_KIND_LABEL[r.kind]}{r.cashDelta ? ` ${r.cashDelta}꿈` : ""} · {r.createdAt.toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" })}</span>
          </div>
        )) : <p className="muted">아직 기록이 없어요. 좋은 일이에요!</p>}
      </section>
    </>
  );
}
