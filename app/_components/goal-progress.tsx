import { won } from "../../lib/odyssey/config.ts";

/** 공동체 목표 진행도: 금액과 참여. 이름은 싣지 않는다. */
export function GoalProgress({ total, target, joined, members, minDonations }: { total: number; target: number; joined: number; members: number; minDonations: number }) {
  const bar = (label: string, value: number, max: number, text: string) => (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><span>{label}</span><strong>{text}</strong></div>
      <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}><i style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} /></div>
    </div>
  );
  return (
    <div className="stack">
      {bar("모인 기금", total, target, `${total.toLocaleString("ko-KR")} / ${won(target)}`)}
      {bar(`${minDonations}번 이상 참여한 친구`, joined, members, `${joined} / ${members}명`)}
    </div>
  );
}
