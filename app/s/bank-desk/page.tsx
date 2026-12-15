// 은행원 창구: 기본직업이 은행원인 학생만. 개인 정보 보호를 위해 친구별 이름·금액 없이 반 전체 합계만 보여 준다.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFeature } from "@/lib/server/session.ts";
import { bankDesk } from "@/lib/server/services/life.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { won } from "@/lib/odyssey/config.ts";

export default async function BankDeskPage() {
  const gate = await requireFeature("bank");
  if (gate.student.jobCode !== "banker") notFound();
  if (gate.locked) return <LockedView feature="bank" requirement={gate.requirement} />;
  const desk = await bankDesk(gate.db, gate.student.classId, gate.today);
  const saverPct = desk.students ? Math.round((desk.savers / desk.students) * 100) : 0;
  return (
    <>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">🏦 은행원 창구</span><h1 style={{ fontSize: 22 }}>우리 반 은행 장부</h1>
          <p className="muted">친구 한 명 한 명의 돈은 비밀이에요. 은행원은 반 전체 합계를 보고 은행이 잘 돌아가는지 살펴요.</p></div></div>
        <div className="grid-2">
          <div><span className="muted">우리 반 저축 합계</span><p className="big-number">{won(desk.totalSavings)}</p></div>
          <div><span className="muted">이번 금요일 예상 이자 합계 ({Math.round(desk.interestRate * 100)}%)</span><p className="big-number">{won(desk.expectedInterest)}</p></div>
        </div>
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
          <p className="muted">아직 저축하지 않은 친구에게 은행 이용법을 알려 주면 &lsquo;저축 안내하기&rsquo; 업무가 돼요.</p>
        </section>
      </div>
      <section className="card stack">
        <span className="eyebrow">은행원 체크리스트</span>
        <ul className="checklist">
          <li>오늘 저축·찾기 건수가 평소와 비슷한가요?</li>
          <li>저축 합계가 어제보다 줄었다면, 찾는 친구가 많았던 까닭을 생각해 봐요.</li>
          <li>금요일에는 이자가 붙어요. 예상 이자를 친구들에게 알려 줄 수 있어요.</li>
        </ul>
        <p className="muted">살펴본 내용은 <Link href="/s">오늘의 항해</Link>에서 &lsquo;은행 장부 확인&rsquo; 업무로 기록해요.</p>
      </section>
    </>
  );
}
