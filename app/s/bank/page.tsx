import { requireFeature } from "@/lib/server/session.ts";
import { ECONOMY, won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { WordHelp } from "../../_components/word-help.tsx";
import { BankForm } from "./bank-form.tsx";
import { Icon } from "../../_components/icon.tsx";

export default async function BankPage() {
  const gate = await requireFeature("bank");
  if (gate.locked) return <LockedView feature="bank" requirement={gate.requirement} />;
  const { student, open } = gate;
  const goal = ECONOMY.myRoomSavingGoal;
  const pct = Math.min(100, Math.round((student.savings / goal) * 100));
  return (
    <>
      <WordHelp words={["saving", "interest"]} />
      <section className="card">
        <div className="card-title"><div><h2 className="page-lead">번 돈의 일부를 저축해 보세요</h2></div></div>
        <div className="money-pair">
          <div className="money-box tone-sun"><span className="money-ico"><Icon name="wallet" size={26} /></span><div><small>현금</small><strong className="money">{won(student.cash)}</strong></div></div>
          <div className="money-box tone-leaf"><span className="money-ico"><Icon name="piggy" size={26} /></span><div><small>저축</small><strong className="money">{won(student.savings)}</strong></div></div>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>저축에는 {ECONOMY.salaryStartsWeek}주차부터 매주 주급날 {Math.round(ECONOMY.weeklyInterestRate * 100)}% 이자가 붙어요.</p>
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
