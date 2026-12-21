import { requireFeature } from "@/lib/server/session.ts";
import { recentTransactions } from "@/lib/server/services/progress.ts";
import { MONEY_KIND_LABEL } from "@/lib/server/services/money.ts";
import { won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { WordHelp } from "../../_components/word-help.tsx";
import { Icon } from "../../_components/icon.tsx";

export default async function WalletPage() {
  const gate = await requireFeature("wallet");
  if (gate.locked) return <LockedView feature="wallet" requirement={gate.requirement} />;
  const { db, student } = gate;
  const rows = await recentTransactions(db, student.id);
  return (
    <>
      <WordHelp words={["ggum", "salary", "saving", "interest", "rent"]} />
      <div className="grid-2">
        <section className="card stat-card tone-sun"><span className="icon-tile"><Icon name="wallet" size={28} /></span><div><span className="eyebrow">지금 가진 현금</span><p className="big-number">{won(student.cash)}</p><p className="muted">{student.jobTitle} 주급은 {won(student.salary)}이에요. 그 주에 기본업무를 확인받으면 금요일 정산 때 들어와요.</p></div></section>
        <section className="card stat-card tone-leaf"><span className="icon-tile"><Icon name="piggy" size={28} /></span><div><span className="eyebrow">저축한 돈</span><p className="big-number">{won(student.savings)}</p><p className="muted">매주 금요일 정산 때 이자가 붙어요.</p></div></section>
      </div>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow"><Icon name="receipt" size={16} /> 돈의 흐름</span><h2>최근 기록</h2><p className="muted">초록색은 들어온 돈, 빨간색은 나간 돈이에요.</p></div></div>
        {rows.length ? (
          <div className="ledger">
            {rows.map((r) => {
              const delta = r.cashDelta || r.savingsDelta;
              return (
                <div key={r.id} className="ledger-row">
                  <div><strong>{MONEY_KIND_LABEL[r.kind] ?? r.kind}</strong><small>{r.memo} · {r.createdAt.toLocaleDateString("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" })}</small></div>
                  <span className={`money ${delta >= 0 ? "plus" : "minus"}`}>{r.cashDelta ? `현금 ${r.cashDelta > 0 ? "+" : ""}${r.cashDelta.toLocaleString()}` : ""}{r.cashDelta && r.savingsDelta ? " · " : ""}{r.savingsDelta ? `저축 ${r.savingsDelta > 0 ? "+" : ""}${r.savingsDelta.toLocaleString()}` : ""}</span>
                  <small className="muted">{won(r.cashAfter)}</small>
                </div>
              );
            })}
          </div>
        ) : <div className="empty"><span className="empty-icon"><Icon name="inbox" size={30} /></span><p>아직 기록이 없어요.</p></div>}
      </section>
    </>
  );
}
