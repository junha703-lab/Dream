import { requireFeature } from "@/lib/server/session.ts";
import { seatMap } from "@/lib/server/services/life.ts";
import { recentTransactions } from "@/lib/server/services/progress.ts";
import { ECONOMY, SEAT_KINDS, isSeatKind, won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { WordHelp } from "../../_components/word-help.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { requestSeatAction } from "../../actions.ts";
import { ClassroomMap, hasLayout } from "../../_components/classroom-map.tsx";

const kindInfo = (kind: string) => (isSeatKind(kind) ? SEAT_KINDS[kind] : SEAT_KINDS.standard);

export default async function HomePage() {
  const gate = await requireFeature("housing");
  if (gate.locked) return <LockedView feature="housing" requirement={gate.requirement} />;
  const { db, student, voyage } = gate;
  const map = await seatMap(db, student.id, student.classId);
  const rentPaid = (await recentTransactions(db, student.id, 60)).filter((r) => r.kind === "rent");
  const rentStarted = voyage.week >= ECONOMY.rentStartsWeek;
  const pending = map.seats.find((s) => s.id === map.pendingSeatId);
  return (
    <>
      <WordHelp words={["rent"]} />
      <section className="card">
        <div className="card-title"><div><h2 className="page-lead">내가 지내는 자리</h2></div></div>
        {map.mine ? (
          <div className="grid-2">
            <div><span className="muted">내 자리</span><p className="big-number">{kindInfo(map.mine.kind).icon} {map.mine.label}</p><p className="muted">{kindInfo(map.mine.kind).label}</p></div>
            <div><span className="muted">주거비(한 주)</span><p className="big-number">{won(map.mine.rent)}</p>
              <p className="muted">{rentStarted ? "매주 금요일 정산 때 현금에서 나가요." : `${ECONOMY.rentStartsWeek}주차 금요일 정산부터 내요.`}</p></div>
          </div>
        ) : <p className="notice notice--info">아직 배정된 자리가 없어요. 아래에서 원하는 자리를 신청하거나 선생님께 여쭤 보세요.</p>}
        {pending ? (
          <ActionForm action={requestSeatAction} inline>
            <p className="notice notice--info" style={{ margin: "12px 0 0" }}>{map.pendingStatus === "reserved" ? `✅ 선생님이 확인했어요. 금요일 정산 때 ${pending.label} 자리로 옮겨요.` : `⏳ ${pending.label} 자리를 신청했어요. 선생님이 확인하면 금요일 정산 때 옮겨 앉아요.`}</p>
            <input type="hidden" name="op" value="cancel" />
            <button className="btn btn--ghost btn--small" style={{ marginTop: 12 }}>신청 취소</button>
          </ActionForm>
        ) : null}
      </section>

      <section className="card">
        <div className="card-title"><div><span className="eyebrow">자리 고르기</span><h2>우리 교실 자리</h2>
          <p className="muted">칠판에서 먼 뒷자리와 창가 자리는 인기가 많아서 주거비가 더 들어요. 자리는 언제든 신청할 수 있지만, 옮기는 건 금요일 주급 정산 때 한꺼번에 해요. 내 현금과 저축을 생각해서 골라 보세요.</p></div></div>
        <div className="row" style={{ marginBottom: 12 }}>
          {Object.values(SEAT_KINDS).map((k) => <span key={k.label} className="pill pill--gray">{k.icon} {k.label} {won(k.rent)}/주</span>)}
        </div>
        {hasLayout(map.seats) ? (
          <ClassroomMap seats={map.seats} label="우리 교실 자리 배치도" render={(seat) => {
            const info = kindInfo(seat.kind);
            const state = seat.mine ? "mine" : seat.taken ? "taken" : seat.id === map.pendingSeatId ? "pending" : "free";
            const body = <><span aria-hidden="true">{info.icon}</span><strong>{seat.label}</strong><small>{won(seat.rent)}</small>
              <small className="map-seat-state">{state === "mine" ? "내 자리" : state === "pending" ? (map.pendingStatus === "reserved" ? "옮길 자리" : "신청함") : state === "taken" ? "사용 중" : pending ? "빈 자리" : "신청"}</small></>;
            return state === "free" && !pending ? (
              <ActionForm action={requestSeatAction}>
                <input type="hidden" name="seatId" value={seat.id} />
                <button className={`map-seat map-seat--${seat.kind} map-seat--free`} aria-label={`${seat.label} ${info.label} 신청하기, 한 주 ${won(seat.rent)}`}>{body}</button>
              </ActionForm>
            ) : <div className={`map-seat map-seat--${seat.kind} map-seat--${state}`}>{body}</div>;
          }} />
        ) : map.seats.length ? (
          <div className="seat-grid">
            {map.seats.map((seat) => {
              const info = kindInfo(seat.kind);
              const state = seat.mine ? "mine" : seat.taken ? "taken" : seat.id === map.pendingSeatId ? "pending" : "free";
              return (
                <div key={seat.id} className={`seat seat--${state}`}>
                  <span className="seat-icon" aria-hidden="true">{info.icon}</span>
                  <strong>{seat.label}</strong>
                  <small>{won(seat.rent)}/주</small>
                  {state === "free" ? (
                    <ActionForm action={requestSeatAction}>
                      <input type="hidden" name="seatId" value={seat.id} />
                      <button className="btn btn--small btn--ghost" aria-label={`${seat.label} 신청하기`}>신청</button>
                    </ActionForm>
                  ) : <small className="seat-state">{state === "mine" ? "내 자리" : state === "pending" ? "신청함" : "사용 중"}</small>}
                </div>
              );
            })}
          </div>
        ) : <p className="muted">선생님이 아직 자리를 만들지 않았어요.</p>}
      </section>

      <section className="card">
        <div className="card-title"><div><span className="eyebrow">주거비 기록</span><h2>낸 주거비</h2></div></div>
        {rentPaid.length ? (
          <div className="ledger">
            {rentPaid.map((r) => (
              <div key={r.id} className="ledger-row"><div><strong>{r.memo}</strong></div><span className="money minus">현금 {r.cashDelta.toLocaleString()}</span><small className="muted">{won(r.cashAfter)}</small></div>
            ))}
          </div>
        ) : <p className="muted">아직 낸 주거비가 없어요.</p>}
      </section>
    </>
  );
}
