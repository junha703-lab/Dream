// 아직 화면을 만들지 않은 기능(4~5단계). 잠겨 있으면 데이터 없이 잠금 안내만 보여 준다.
import { notFound } from "next/navigation";
import { requireFeature } from "@/lib/server/session.ts";
import { FEATURE_INFO, type FeatureKey } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";

const BY_SEGMENT: Record<string, FeatureKey> = {
  "my-room": "my_room", community: "community_fund", log: "voyage_log",
};

export default async function FeaturePage({ params }: { params: Promise<{ feature: string }> }) {
  const feature = BY_SEGMENT[(await params).feature];
  if (!feature) notFound();
  const gate = await requireFeature(feature);
  if (gate.locked) return <LockedView feature={feature} requirement={gate.requirement} />;
  const info = FEATURE_INFO[feature];
  return (
    <section className="card locked-page">
      <span className="lock-icon" aria-hidden="true">{info.icon}</span>
      <h1 style={{ fontSize: 22 }}>{info.label}</h1>
      <p className="muted">이 항로는 열렸지만, 화면은 곧 도착해요. 조금만 기다려 주세요!</p>
    </section>
  );
}
