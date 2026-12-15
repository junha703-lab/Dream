import { requireFeature } from "@/lib/server/session.ts";
import { ECONOMY, won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { BankForm } from "./bank-form.tsx";

export default async function BankPage() {
  const gate = await requireFeature("bank");
  if (gate.locked) return <LockedView feature="bank" requirement={gate.requirement} />;
  const { student, open } = gate;
  const goal = ECONOMY.myRoomSavingGoal;
  const pct = Math.min(100, Math.round((student.savings / goal) * 100));
  return (
    <>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">🏦 우리 반 은행</span><h2>번 돈의 일부를 저축해 보세요</h2></div></div>
        <div className="grid-2">
          <div><span className="muted">현금</span><p className="big-number">{won(student.cash)}</p></div>
          <div><span className="muted">저축</span><p className="big-number">{won(student.savings)}</p></div>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>저축에는 매주 금요일 {Math.round(ECONOMY.weeklyInterestRate * 100)}% 이자가 붙어요.</p>
      </section>
      <div className="grid-2">
        <BankForm kind="save" max={student.cash} />
        <BankForm kind="withdraw" max={student.savings} />
      </div>
      {!open.has("my_room") ? (
        <section className="card stack">
          <div className="row" style={{ justifyContent: "space-between" }}><strong>🎯 저축 목표 {won(goal)}</strong><span className="money">{pct}%</span></div>
          <div className="progress"><i style={{ width: `${pct}%` }} /></div>
          <p className="muted">목표에 닿으면 새로운 공간이 열려요.</p>
        </section>
      ) : null}
    </>
  );
}
