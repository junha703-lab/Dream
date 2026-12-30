// 은행원 창구: 기본직업이 은행원인 학생만. 반 전체 합계와 학생별 저축 금액을 본다(현금은 보이지 않는다).
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFeature } from "@/lib/server/session.ts";
import { bankDesk } from "@/lib/server/services/life.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { won } from "@/lib/odyssey/config.ts";
import { koreanDate } from "@/lib/odyssey/calendar.ts";
import { weeklyInterest } from "@/lib/odyssey/economy.ts";

export default async function BankDeskPage() {
  const gate = await requireFeature("bank");
  if (gate.student.jobCode !== "banker") notFound();
  if (gate.locked) return <LockedView feature="bank" requirement={gate.requirement} />;
  const desk = await bankDesk(gate.db, gate.student.classId, gate.today);
  const saverPct = desk.students ? Math.round((desk.savers / desk.students) * 100) : 0;
  return (
    <>
      <section className="card">
        <div className="card-title"><div><h2 className="page-lead">우리 반 은행 장부</h2>
          <p className="muted">은행원만 볼 수 있는 장부예요. 🤫 친구의 저축 금액은 다른 사람에게 말하지 않아요.</p></div></div>
        <div className="desk-sum">
          <div><span className="muted">🏦 우리 반 {desk.students}명의 저축 합계</span><p className="big-number">{won(desk.totalSavings)}</p>
            <strong>{desk.changeFromYesterday > 0 ? `📈 어제보다 ${won(desk.changeFromYesterday)} 늘었어요` : desk.changeFromYesterday < 0 ? `📉 어제보다 ${won(-desk.changeFromYesterday)} 줄었어요` : "어제와 같아요"}</strong></div>
          {desk.nextSettle ? (
            <>
              <div className="is-interest"><span className="muted">📈 {koreanDate(desk.nextSettle.date)} 정산 때 예상 이자 ({Math.round(desk.interestRate * 100)}%)</span><p className="big-number">+{won(desk.expectedInterest)}</p></div>
              <div><span className="muted">💰 이자가 붙으면</span><p className="big-number">{won(desk.totalSavings + desk.expectedInterest)}</p></div>
            </>
          ) : null}
        </div>
        {desk.nextSettle ? <p className="muted" style={{ marginTop: 10 }}>지금 저축으로 셈한 예상이에요. 정산 전에 저축하거나 찾으면, 또 주거비가 저축에서 나가면 달라져요.</p> : null}
      </section>
      <section className="card">
        <div className="card-title"><div><h2>학생별 저축</h2></div></div>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>번호·이름</th><th>저축</th>{desk.nextSettle ? <th>예상 이자</th> : null}</tr></thead>
          <tbody>{desk.accounts.map((s) => <tr key={s.number}><td><strong>{s.number}. {s.name}</strong></td><td className="money">{won(s.savings)}</td>{desk.nextSettle ? <td className="money">+{won(s.interest)}</td> : null}</tr>)}</tbody>
        </table></div>
      </section>
      <div className="grid-2">
        <section className="card stack">
          <span className="eyebrow">오늘 창구 기록</span>
          <div className="row" style={{ justifyContent: "space-between" }}><span>저축</span><strong>{desk.todaySaving.n}건 · {won(desk.todaySaving.total)}</strong></div>
          <div className="row" style={{ justifyContent: "space-between" }}><span>저축 찾기</span><strong>{desk.todayWithdrawal.n}건 · {won(desk.todayWithdrawal.total)}</strong></div>
        </section>
        <section className="card stack">
          <span className="eyebrow">저축하는 친구</span>
          <div className="row" style={{ justifyContent: "space-between" }}><span>{desk.students}명 중</span><strong>{desk.savers}명</strong></div>
          <div className="progress"><i style={{ width: `${saverPct}%` }} /></div>
          <p className="muted">친구 한 명에게 같이 저축해 보자고 권하면 &lsquo;저축 권유하기&rsquo; 업무가 돼요. 얼마를 모았는지는 묻지 않아요.</p>
        </section>
      </div>
      <section className="card stack">
        <span className="eyebrow">이자 주는 날 준비</span>
        <p>이자 = 저축한 꿈 × {Math.round(desk.interestRate * 100)} ÷ 100 <span className="muted">(1꿈보다 작은 수는 버려요)</span></p>
        {[500, 1000, 2000].map((amount) => (
          <div key={amount} className="row" style={{ justifyContent: "space-between" }}><span>{won(amount)}을 저축했다면</span><strong>일주일 이자 {won(weeklyInterest(amount))}</strong></div>
        ))}
        <p className="muted">먼저 스스로 계산한 뒤 맞춰 보고, ‘오늘의 돈 퀴즈’로 친구에게 내 봐요. 이자는 주급날 앱이 자동으로 넣어 줘요.</p>
      </section>
      <section className="card stack">
        <span className="eyebrow">은행원 체크리스트</span>
        <ul className="checklist">
          <li>오늘 저축·찾기 건수가 평소와 비슷한가요?</li>
          <li>저축 합계가 어제보다 줄었다면, 찾는 친구가 많았던 까닭을 생각해 봐요.</li>
          <li>주급날에는 이자가 붙어요. 예상 이자를 친구들에게 알려 줄 수 있어요.</li>
        </ul>
        <p className="muted">반 전체 합계만 말해 주면 &lsquo;오늘의 은행 소식&rsquo; 업무가 돼요. <Link href="/s">오늘의 항해</Link>에서 기록해요.</p>
      </section>
    </>
  );
}
