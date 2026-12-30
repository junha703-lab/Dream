import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { rentBoard, rentDay, type RentRow } from "@/lib/server/services/bills.ts";
import { settleableWeeks } from "@/lib/server/services/teacher.ts";
import { koreanDate } from "@/lib/odyssey/calendar.ts";
import { ECONOMY, won } from "@/lib/odyssey/config.ts";
import { collectRentAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { Icon } from "../../_components/icon.tsx";

const STATE: Record<RentRow["state"], { label: string; pill: string }> = {
  self: { label: "✓ 직접 냈어요", pill: "pill--leaf" },
  collected: { label: "✓ 걷었어요", pill: "pill--leaf" },
  due: { label: "아직 안 냈어요", pill: "pill--sun" },
  short: { label: "현금이 모자라요", pill: "pill--coral" },
  no_seat: { label: "자리 없음", pill: "pill--gray" },
};

export default async function RentPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { db, teacher, voyage, today } = await requireTeacher();
  const first = ECONOMY.rentStartsWeek;
  if (!teacher.startDate || voyage.phase === "before" || voyage.week < first) {
    return <section className="card"><span className="eyebrow"><Icon name="receipt" size={16} /> 주거비(세금)</span><h1 style={{ fontSize: 22 }}>주거비 걷기</h1><p className="muted">주거비는 {first}주차부터 걷어요.</p></section>;
  }
  const asked = Number((await searchParams).week);
  const week = Number.isInteger(asked) && asked >= first && asked <= voyage.week ? asked : voyage.week;
  const [rows, unsettled] = await Promise.all([rentBoard(db, teacher.classId, week), settleableWeeks(db, teacher.classId, teacher.startDate, today)]);
  const day = rentDay(teacher.startDate, week);
  const open = day <= today;
  const paid = rows.filter((r) => r.state === "self" || r.state === "collected");
  const due = rows.filter((r) => r.state === "due");
  const waiting = rows.filter((r) => r.state === "due" || r.state === "short");
  const owing = paid.length + waiting.length;
  const weeks = Array.from({ length: voyage.week - first + 1 }, (_, i) => first + i);
  return (
    <>
      <section className="card stack">
        <div><span className="eyebrow"><Icon name="receipt" size={16} /> 주거비(세금) · 한 주에 한 번 {won(ECONOMY.weeklyRent)}</span><h1 style={{ fontSize: 22 }}>{week}주차 주거비 걷기</h1></div>
        {weeks.length > 1 ? <nav className="row" aria-label="주차 고르기">{weeks.map((w) => <Link key={w} href={`/t/rent?week=${w}`} prefetch={false} className={`pill ${w === week ? "" : "pill--gray"}`} aria-current={w === week ? "page" : undefined}>{w}주차</Link>)}</nav> : null}
        <div className="rent-sum"><strong>{paid.length}<small> / {owing}명 냈어요</small></strong><span className="muted">걷는 날 {koreanDate(day)}</span></div>
        <div className="progress"><i style={{ width: `${owing ? (paid.length / owing) * 100 : 0}%` }} /></div>
        {open && unsettled.includes(week) ? <p className="notice notice--info">{week}주차 주급이 아직 안 나갔어요. <Link href="/t#settle">정산</Link>을 먼저 하면 현금이 모자란 학생이 줄어요.</p> : null}
        {/* 폼은 늘 그려 두어 걷은 뒤 결과 문구가 남게 한다 */}
        <ActionForm action={collectRentAction} inline confirm={`${week}주차 주거비 ${won(ECONOMY.weeklyRent)}을 ${due.length}명에게 걷을까요? 이미 낸 학생은 걷지 않아요.`}>
          <input type="hidden" name="week" value={week} />
          <button className="btn btn--sun" disabled={!open || !due.length}>{!open ? `${koreanDate(day)}부터 걷을 수 있어요` : due.length ? `${due.length}명에게 한꺼번에 걷기` : waiting.length ? "지금 걷을 수 있는 학생이 없어요" : "모두 냈어요"}</button>
        </ActionForm>
      </section>

      <section className="card">
        <div className="card-title"><div><h2>누가 냈나요?</h2></div></div>
        {rows.length ? (
          <ul className="rent-list">
            {rows.map((r) => <li key={r.id} className={r.state === "self" || r.state === "collected" ? "is-paid" : ""}><strong>{r.number}. {r.name}</strong><span className={`pill ${STATE[r.state].pill}`}>{STATE[r.state].label}</span><small className="muted">현금 {won(r.cash)}</small></li>)}
          </ul>
        ) : <p className="muted">아직 학생이 없어요.</p>}
      </section>
    </>
  );
}
