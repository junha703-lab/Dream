import { requireFeature } from "@/lib/server/session.ts";
import { seatMap } from "@/lib/server/services/life.ts";
import { myBills } from "@/lib/server/services/bills.ts";
import { myTimeout } from "@/lib/server/services/conduct.ts";
import { addDays, koreanDate, nextSeatChange } from "@/lib/odyssey/calendar.ts";
import { recentTransactions } from "@/lib/server/services/progress.ts";
import { ECONOMY, SEAT_KINDS, TEACHER_SEAT, isSeatKind, won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { WordHelp } from "../../_components/word-help.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { requestSeatAction } from "../../actions.ts";
import { PayBills } from "../../_components/pay-bills.tsx";
import { ClassroomMap, hasLayout } from "../../_components/classroom-map.tsx";

const kindInfo = (kind: string) => (isSeatKind(kind) ? SEAT_KINDS[kind] : SEAT_KINDS.standard);

export default async function HomePage() {
  const gate = await requireFeature("housing");
  if (gate.locked) return <LockedView feature="housing" requirement={gate.requirement} />;
  const { db, student, voyage } = gate;
  const [map, recent, timeout, bills] = await Promise.all([seatMap(db, student.id, student.classId), recentTransactions(db, student.id, 60), myTimeout(db, student.id), myBills(db, student.id, student.classId, voyage)]);
  const rentPaid = recent.filter((r) => r.kind === "rent" || r.kind === "seat_fee");
  const rentStarted = voyage.week >= ECONOMY.rentStartsWeek;
  // 자리 바꾸는 날: 3·5·7주차 월요일. 세 번이 끝나면 신청도 닫힌다
  const change = nextSeatChange(voyage.rawDay ? addDays(voyage.date, 1 - voyage.rawDay) : null, voyage.date);
  const when = change ? (change.isToday ? "오늘" : `${change.week}주차 ${koreanDate(change.date)}`) : "";
  const classSeats = map.seats.filter((s) => s.kind !== TEACHER_SEAT.kind);
  const teacherSeat = map.seats.find((s) => s.kind === TEACHER_SEAT.kind);
  const pending = classSeats.find((s) => s.id === map.pendingSeatId);
  return (
    <>
      <WordHelp words={["rent", "seat_fee"]} />
      <section className="card">
        <div className="card-title"><div><h2 className="page-lead">내가 지내는 자리</h2></div></div>
        {map.mine ? (
          <div className="grid-2">
            <div><span className="muted">내 자리</span><p className="big-number">{kindInfo(map.mine.kind).icon} {map.mine.label}</p><p className="muted">{kindInfo(map.mine.kind).label}</p></div>
            <div><span className="muted">주거비(세금, 한 주)</span><p className="big-number">{won(map.mine.rent)}</p>
              <p className="muted">{bills.rent.state === "paid" ? "✓ 이번 주 주거비는 냈어요." : rentStarted ? "매주 주급날 정산 때 현금에서 나가고, 모자란 만큼은 저축에서 나가요." : `${ECONOMY.rentStartsWeek}주차 주급날 정산부터 내요.`}</p></div>
          </div>
        ) : <p className="notice notice--info">아직 배정된 자리가 없어요. 아래에서 원하는 자리를 신청하거나 선생님께 여쭤 보세요.</p>}
        {timeout ? <p className="notice notice--info" style={{ margin: "12px 0 0" }}>🪑 지금은 선생님 옆자리예요. 내 자리 {timeout.original}은(는) 비워 두었고, 다음 주급날 정산 때 돌아가요.</p> : null}
        {pending ? (
          <ActionForm action={requestSeatAction} inline>
            <p className="notice notice--info" style={{ margin: "12px 0 0" }}>{map.pendingStatus === "reserved" ? `✅ 선생님이 확인했어요. ${when} ${pending.label} 자리로 옮겨요.` : `⏳ ${pending.label} 자리를 신청했어요. 선생님이 확인하면 ${when} 옮겨 앉아요.`}</p>
            <input type="hidden" name="op" value="cancel" />
            <button className="btn btn--ghost btn--small" style={{ marginTop: 12 }}>신청 취소</button>
          </ActionForm>
        ) : null}
      </section>

      <section className="card">
        <div className="card-title"><div><span className="eyebrow">자리 고르기</span><h2>우리 교실 자리</h2>
          <p className="muted">주거비(세금)는 어느 자리든 같아요. 다른 자리로 옮기고 싶으면 자리 선점비를 한 번 내야 해요. {change ? "친구가 앉은 자리도 신청할 수 있고, 그 친구는 자리 바꾸는 날 무작위로 새 자리에 앉아요." : "자리 바꾸기 세 번이 모두 끝나서 이제 신청할 수 없어요."} 정말 옮길 만한지 내 현금과 저축을 생각해 보세요.</p></div></div>
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="pill pill--gray">🏛️ 주거비(세금) {won(ECONOMY.weeklyRent)}/주 · 모든 자리 같음</span>
          {change ? <span className="pill">🔄 다음 자리 바꾸는 날 {when}</span> : null}
          <span className="pill pill--sun">🎟️ 자리 선점비 {won(ECONOMY.seatClaimFee)} · 옮길 때 한 번</span>
          <PayBills bills={bills} cash={student.cash} rentFrom={ECONOMY.rentStartsWeek} />
        </div>
        {hasLayout(classSeats) ? (
          <ClassroomMap seats={classSeats} label="우리 교실 자리 배치도" teacherSeat={teacherSeat ? <div className={`map-seat map-seat--teacher${teacherSeat.mine ? " map-seat--mine" : ""}`}><strong>{teacherSeat.label}</strong>{teacherSeat.mine ? <small className="map-seat-state">지금 내 자리</small> : null}</div> : null} render={(seat) => {
            const info = kindInfo(seat.kind);
            const state = seat.mine ? "mine" : seat.id === map.pendingSeatId ? "pending" : seat.claimable ? "free" : "taken";
            const body = <><span aria-hidden="true">{info.icon}</span><strong>{seat.label}</strong>
              <small className="map-seat-state">{state === "mine" ? "내 자리" : state === "pending" ? (map.pendingStatus === "reserved" ? "옮길 자리" : "신청함") : state === "taken" ? "선점됨" : pending || !change ? (seat.taken ? "사용 중" : "빈 자리") : seat.taken ? "사용 중 · 신청" : "신청"}</small></>;
            return state === "free" && !pending && change ? (
              <ActionForm action={requestSeatAction} confirm={`${seat.label} 자리를 신청할까요? 선점비는 ${won(ECONOMY.seatClaimFee)}이에요.`}>
                <input type="hidden" name="seatId" value={seat.id} />
                <button className={`map-seat map-seat--${seat.kind} map-seat--free`} aria-label={`${seat.label} 신청하기, 자리 선점비 ${won(ECONOMY.seatClaimFee)}`}>{body}</button>
              </ActionForm>
            ) : <div className={`map-seat map-seat--${seat.kind} map-seat--${state}`}>{body}</div>;
          }} />
        ) : classSeats.length ? (
          <div className="seat-grid">
            {classSeats.map((seat) => {
              const info = kindInfo(seat.kind);
              const state = seat.mine ? "mine" : seat.id === map.pendingSeatId ? "pending" : seat.claimable ? "free" : "taken";
              return (
                <div key={seat.id} className={`seat seat--${state}`}>
                  <span className="seat-icon" aria-hidden="true">{info.icon}</span>
                  <strong>{seat.label}</strong>
                  {state === "free" && change ? (
                    <ActionForm action={requestSeatAction} confirm={`${seat.label} 자리를 신청할까요? 선점비는 ${won(ECONOMY.seatClaimFee)}이에요.`}>
                      <input type="hidden" name="seatId" value={seat.id} />
                      <button className="btn btn--small btn--ghost" aria-label={`${seat.label} 신청하기`}>신청</button>
                    </ActionForm>
                  ) : <small className="seat-state">{state === "mine" ? "내 자리" : state === "pending" ? "신청함" : state === "free" ? (seat.taken ? "사용 중" : "빈 자리") : "선점됨"}</small>}
                </div>
              );
            })}
          </div>
        ) : <p className="muted">선생님이 아직 자리를 만들지 않았어요.</p>}
      </section>

      <section className="card">
        <div className="card-title"><div><span className="eyebrow">주거비 기록</span><h2>낸 주거비(세금)·선점비</h2></div></div>
        {rentPaid.length ? (
          <div className="ledger">
            {rentPaid.map((r) => (
              <div key={r.id} className="ledger-row"><div><strong>{r.memo}</strong></div><span className={`money ${r.cashDelta > 0 ? "plus" : r.cashDelta < 0 || r.savingsDelta < 0 ? "minus" : ""}`}>{[r.cashDelta ? `현금 ${r.cashDelta > 0 ? "+" : ""}${r.cashDelta.toLocaleString("ko-KR")}` : "", r.savingsDelta ? `저축 ${r.savingsDelta.toLocaleString("ko-KR")}` : ""].filter(Boolean).join(" · ") || "미리 냄"}</span><small className="muted">{won(r.cashAfter)}</small></div>
            ))}
          </div>
        ) : <p className="muted">아직 낸 세금이 없어요.</p>}
      </section>
    </>
  );
}
