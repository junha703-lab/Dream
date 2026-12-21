import Link from "next/link";
import { FEATURE_INFO, type FeatureKey } from "@/lib/odyssey/config.ts";
import type { LockInfo } from "@/lib/odyssey/unlocks.ts";
import { Icon, ROUTE_ICON } from "./icon.tsx";

/** 잠긴 기능 주소로 들어왔을 때: 데이터 없이 조건과 진행도만 보여 준다. */
export function LockedView({ feature, requirement }: { feature: FeatureKey; requirement: LockInfo }) {
  const info = FEATURE_INFO[feature];
  const pct = requirement.target ? Math.round((requirement.current / requirement.target) * 100) : 0;
  // 조건을 채웠는데 잠겨 있으면 선생님이 다시 잠근 것이다
  if (requirement.current >= requirement.target && !requirement.waitingForDay) {
    return (
      <section className="card locked-page">
        <span className="lock-icon" aria-hidden="true">🔒</span>
        <h1 style={{ fontSize: 22 }}>지금은 {info.label} 메뉴를 쉬고 있어요</h1>
        <p className="muted">선생님이 잠시 닫아 두었어요. 내 기록은 그대로 있으니 선생님께 여쭤보세요.</p>
        <Link className="btn btn--ghost" href="/s">오늘의 항해로 돌아가기</Link>
      </section>
    );
  }
  const left = Math.max(0, requirement.target - requirement.current);
  return (
    <section className="card locked-page">
      <span className="lock-badge"><Icon name={ROUTE_ICON[info.path] ?? "sparkle"} size={44} stroke={1.8} /><b><Icon name="lock" size={20} /></b></span>
      <div className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">아직 잠긴 항로예요</span>
        <h2 className="page-lead">{info.lockedTitle}</h2>
        <p className="muted">{info.lockedHint}</p>
      </div>
      <div className="unlock-goal">
        <div className="row" style={{ justifyContent: "space-between" }}><strong className="row" style={{ gap: 6 }}><Icon name="target" size={18} /> {requirement.label}</strong><strong className="money">{requirement.current.toLocaleString()} / {requirement.target.toLocaleString()}</strong></div>
        <div className="progress" role="progressbar" aria-label={requirement.label} aria-valuemin={0} aria-valuemax={requirement.target} aria-valuenow={requirement.current}><i style={{ width: `${pct}%` }} /></div>
        {requirement.waitingForDay
          ? <p><b>할 일은 다 했어요!</b> 새 항로는 D{requirement.openDay}에 열려요. 조금만 기다려 주세요.</p>
          : <p>{pct >= 50 ? "거의 다 왔어요! " : "천천히 하나씩 해 봐요. "}{left ? `앞으로 ${left.toLocaleString()}만 더 채우면 열려요.` : ""}</p>}
        {!requirement.waitingForDay && requirement.openDay > 1 ? <p className="muted">빨라도 D{requirement.openDay}부터 열려요.{requirement.floorDay ? ` 늦어도 D${requirement.floorDay}에는 모두에게 열려요.` : ""}</p> : null}
        {!requirement.waitingForDay && requirement.openDay <= 1 && requirement.floorDay ? <p className="muted">걱정 마세요. 늦어도 D{requirement.floorDay}에는 모두에게 열려요.</p> : null}
      </div>
      <Link className="btn" href="/s"><Icon name="clipboard" size={20} /> 오늘 할 일 하러 가기</Link>
    </section>
  );
}
