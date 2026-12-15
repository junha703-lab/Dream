// 아직 화면을 만들지 않은 기능(2~5단계)과 역량 페이지. 잠겨 있으면 데이터 없이 잠금 안내만 보여 준다.
import { notFound } from "next/navigation";
import { requireFeature } from "@/lib/server/session.ts";
import { competencyTotals } from "@/lib/server/services/progress.ts";
import { COMPETENCIES, FEATURE_INFO, type FeatureKey } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { Radar } from "../../_components/radar.tsx";

const BY_SEGMENT: Record<string, FeatureKey> = {
  home: "housing", jobs: "job_board", growth: "competencies", badges: "badges", "my-room": "my_room", community: "community_fund", log: "voyage_log",
};

export default async function FeaturePage({ params }: { params: Promise<{ feature: string }> }) {
  const feature = BY_SEGMENT[(await params).feature];
  if (!feature) notFound();
  const gate = await requireFeature(feature);
  if (gate.locked) return <LockedView feature={feature} requirement={gate.requirement} />;
  const info = FEATURE_INFO[feature];
  if (feature === "competencies") {
    const totals = await competencyTotals(gate.db, gate.student.id);
    return (
      <section className="card stack">
        <div><span className="eyebrow">🧩 나의 역량</span><h1 style={{ fontSize: 22 }}>여러 일을 해 보며 쌓인 나의 힘</h1><p className="muted">점수는 친구와 비교하는 순위가 아니에요. 내가 어떤 경험을 많이 했는지 보여 줘요.</p></div>
        <Radar values={COMPETENCIES.map((c) => ({ label: c.name, value: totals[c.key] ?? 0, color: c.color }))} />
      </section>
    );
  }
  return (
    <section className="card locked-page">
      <span className="lock-icon" aria-hidden="true">{info.icon}</span>
      <h1 style={{ fontSize: 22 }}>{info.label}</h1>
      <p className="muted">이 항로는 열렸지만, 화면은 곧 도착해요. 조금만 기다려 주세요!</p>
    </section>
  );
}
