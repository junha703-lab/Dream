import { requireFeature } from "@/lib/server/session.ts";
import { badgeStats, myBadges } from "@/lib/server/services/growth.ts";
import { BADGES, BADGE_INFO } from "@/lib/odyssey/badges.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { displayBadgeAction } from "../../actions.ts";

export default async function BadgesPage() {
  const gate = await requireFeature("badges");
  if (gate.locked) return <LockedView feature="badges" requirement={gate.requirement} />;
  const { db, student } = gate;
  const mine = await myBadges(db, student.id);
  const stats = await badgeStats(db, student.id);
  const have = new Set<string>(mine.map((b) => b.key));
  const rest = BADGES.filter((key) => !have.has(key));
  return (
    <>
      <section className="card stack">
        <div><span className="eyebrow">🎖️ 배지</span><h1 style={{ fontSize: 22 }}>내가 해 본 일이 배지로 남아요</h1>
          <p className="muted">배지는 등급이 아니라 경험의 기록이에요. 마음에 드는 배지를 대표 배지로 고르면 내 이름 옆에 보여요.</p></div>
        {mine.length ? (
          <div className="badge-grid">
            {mine.map((b) => {
              const info = BADGE_INFO[b.key];
              const displayed = student.displayedBadgeKey === b.key;
              return (
                <article key={b.key} className={`badge-card${displayed ? " badge-card--on" : ""}`}>
                  <span className="badge-icon" aria-hidden="true">{info.icon}</span>
                  <strong>{info.name}</strong>
                  <p className="muted">{info.description}</p>
                  {b.day >= 1 ? <small className="muted">D{b.day}에 받음</small> : null}
                  <ActionForm action={displayBadgeAction}>
                    <input type="hidden" name="badge" value={displayed ? "" : b.key} />
                    <button className={`btn btn--small ${displayed ? "" : "btn--ghost"}`} aria-label={displayed ? `${info.name} 대표 배지 떼기` : `${info.name} 대표 배지로 고르기`}>{displayed ? "✓ 대표 배지" : "대표 배지로"}</button>
                  </ActionForm>
                </article>
              );
            })}
          </div>
        ) : <p className="notice notice--info">아직 받은 배지가 없어요. 아래에서 마음이 가는 경험부터 도전해 보세요.</p>}
      </section>
      {rest.length ? (
        <section className="card stack">
          <div><span className="eyebrow">다음 항해</span><h2>이런 경험을 하면 만날 수 있어요</h2></div>
          <div className="badge-grid">
            {rest.map((key) => {
              const info = BADGE_INFO[key];
              const r = info.requirement(stats);
              return (
                <article key={key} className="badge-card badge-card--next">
                  <span className="badge-icon" aria-hidden="true">{info.icon}</span>
                  <strong>{info.name}</strong>
                  <p className="muted">{info.howTo}</p>
                  <div className="progress" role="progressbar" aria-label={`${info.name} 진행도`} aria-valuemin={0} aria-valuemax={r.target} aria-valuenow={r.current}><i style={{ width: `${Math.round((r.current / r.target) * 100)}%` }} /></div>
                  <small className="muted">{r.label} {r.current.toLocaleString()}/{r.target.toLocaleString()}</small>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
    </>
  );
}
