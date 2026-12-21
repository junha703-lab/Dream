import Link from "next/link";
import { requireFeature } from "@/lib/server/session.ts";
import { growthStage } from "@/lib/odyssey/unlocks.ts";
import { competencyStory, worldCounts } from "@/lib/server/services/growth.ts";
import { COMPETENCIES, JOB_WORLDS, josa } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { AvatarEditor } from "../../_components/avatar-editor.tsx";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { Radar } from "../../_components/radar.tsx";

export default async function GrowthPage() {
  const gate = await requireFeature("competencies");
  if (gate.locked) return <LockedView feature="competencies" requirement={gate.requirement} />;
  const { db, student, open } = gate;
  const stage = student.stageOverride ?? growthStage(gate.open, gate.progress.donations, gate.progress.badgesEarned);
  const story = await competencyStory(db, student.id);
  const worlds = await worldCounts(db, student.id);
  const rows = COMPETENCIES.map((c) => ({ ...c, total: story[c.key]?.total ?? 0, sources: story[c.key]?.sources ?? [] }));
  const max = Math.max(...rows.map((r) => r.total));
  const strongest = max > 0 ? rows.filter((r) => r.total === max) : [];
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  return (
    <>
      <section className="card stack">
        <div><h2 className="page-lead">여러 일을 해 보며 쌓인 나의 힘</h2>
          <p className="muted">친구와 비교하는 점수가 아니에요. 내가 어떤 힘을 자주 썼는지 보여 주는 나만의 지도예요.</p></div>
        {max > 0 ? (
          <>
            <Radar values={rows.map((r) => ({ label: r.name, value: r.total, color: r.color }))} />
            <p className="notice notice--info">지금까지 가장 자주 쓴 힘은 <strong>{josa(strongest.map((r) => r.name).join(", "), "이에요", "예요")}</strong>.</p>
          </>
        ) : <p className="notice notice--info">아직 쌓인 역량이 없어요. 업무를 하고 선생님께 확인받으면 지도가 그려져요.</p>}
      </section>
      <div className="grid-2">
        <section className="card stack">
          <div><span className="eyebrow">여섯 가지 힘</span><h2>어떤 일로 쌓였을까요?</h2><p className="muted">눌러서 뜻과 내가 한 일을 확인해요.</p></div>
          {rows.map((r) => (
            <details key={r.key} className="task-item">
              <summary>{r.name} · {r.total}</summary>
              <p className="muted">{r.description}</p>
              {r.sources.length
                ? <ul className="checklist">{r.sources.slice(0, 5).map((s) => <li key={s.title}>{s.title} <span className="muted">{s.times}번 · +{s.points}</span></li>)}</ul>
                : <p className="muted">아직 이 힘을 쓰는 일을 해 보지 않았어요.</p>}
            </details>
          ))}
        </section>
        <section className="card stack">
          <div><span className="eyebrow">직업 세계 지도</span><h2>내가 가 본 세계</h2></div>
          {JOB_WORLDS.map((w) => {
            const n = (worlds.tasks[w.key] ?? 0) + (worlds.postings[w.key] ?? 0);
            return (
              <div key={w.key} className={`world-row${n ? " world-row--on" : ""}`}>
                <div><strong>{w.name}</strong><p className="muted">{w.description}</p></div>
                <span className={`pill ${n ? "pill--leaf" : "pill--gray"}`}>{n ? `${n}번 경험` : "아직"}</span>
              </div>
            );
          })}
          {open.has("job_board") ? <Link className="btn btn--ghost" href="/s/jobs">새로운 세계의 공고 보러 가기</Link> : null}
        </section>
      </div>
      <AvatarEditor hair={student.avatarHair} background={student.avatarBackground} icon={student.jobIcon} badgeIcon={badge?.icon ?? null} stage={stage} />
    </>
  );
}
