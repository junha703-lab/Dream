import Link from "next/link";
import { FEATURE_INFO, type FeatureKey } from "@/lib/odyssey/config.ts";
import type { Requirement } from "@/lib/odyssey/unlocks.ts";

/** 잠긴 기능 주소로 들어왔을 때: 데이터 없이 조건과 진행도만 보여 준다. */
export function LockedView({ feature, requirement }: { feature: FeatureKey; requirement: Requirement & { floorDay: number | null } }) {
  const info = FEATURE_INFO[feature];
  const pct = requirement.target ? Math.round((requirement.current / requirement.target) * 100) : 0;
  // 조건을 채웠는데 잠겨 있으면 선생님이 다시 잠근 것이다
  if (requirement.current >= requirement.target) {
    return (
      <section className="card locked-page">
        <span className="lock-icon" aria-hidden="true">🔒</span>
        <h1 style={{ fontSize: 22 }}>지금은 {info.label} 메뉴를 쉬고 있어요</h1>
        <p className="muted">선생님이 잠시 닫아 두었어요. 내 기록은 그대로 있으니 선생님께 여쭤보세요.</p>
        <Link className="btn btn--ghost" href="/s">오늘의 항해로 돌아가기</Link>
      </section>
    );
  }
  return (
    <section className="card locked-page">
      <span className="lock-icon" aria-hidden="true">🔒</span>
      <h1 style={{ fontSize: 22 }}>{info.lockedTitle}</h1>
      <p className="muted">{info.lockedHint}</p>
      <div style={{ width: "min(360px, 100%)" }} className="stack">
        <div className="row" style={{ justifyContent: "space-between" }}><span>{requirement.label}</span><strong>{requirement.current.toLocaleString()} / {requirement.target.toLocaleString()}</strong></div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={requirement.target} aria-valuenow={requirement.current}><i style={{ width: `${pct}%` }} /></div>
        {requirement.floorDay ? <p className="muted">늦어도 D{requirement.floorDay}에는 모두에게 열려요.</p> : null}
      </div>
      <Link className="btn btn--ghost" href="/s">오늘의 항해로 돌아가기</Link>
    </section>
  );
}
