import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { classSeats, classTaxTotals, pendingSeatRequests } from "@/lib/server/services/life.ts";
import { roster } from "@/lib/server/services/teacher.ts";
import { ECONOMY, SEAT_CHANGE_WEEKS, SEAT_KINDS, TEACHER_SEAT, isSeatKind, won } from "@/lib/odyssey/config.ts";
import { createSeatsAction, changeSeatsAction, seatAdminAction, seatRequestReviewAction, teacherSeatAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { Icon } from "../../_components/icon.tsx";
import { ClassroomMap, hasLayout } from "../../_components/classroom-map.tsx";
import { koreanDate, nextSeatChange, weekDates } from "@/lib/odyssey/calendar.ts";
import { seatPosition } from "@/lib/odyssey/seat-layout.ts";
import { LayoutBuilder } from "./layout-builder.tsx";

export default async function SeatsPage() {
  const { db, teacher, today } = await requireTeacher();
  const change = nextSeatChange(teacher.startDate, today);
  const [allSeats, requests, reserved, students, tax] = await Promise.all([classSeats(db, teacher.classId), pendingSeatRequests(db, teacher.classId), pendingSeatRequests(db, teacher.classId, "reserved"), roster(db, teacher.classId), classTaxTotals(db, teacher.classId)]);
  const seatList = allSeats.filter((s) => s.kind !== TEACHER_SEAT.kind);
  const teacherSeat = allSeats.find((s) => s.kind === TEACHER_SEAT.kind);
  const claimedCount = seatList.filter((seat) => seat.claimed).length;
  const seated = new Set(allSeats.map((s) => s.occupantId).filter(Boolean));
  const unseated = students.filter((s) => s.status === "active" && !seated.has(s.id));
  const waitingSeat = unseated.filter((s) => !s.tester).length;
  const mapped = hasLayout(seatList);
  const current = mapped ? seatList.flatMap((s) => { const p = seatPosition(s.sortOrder); return p && isSeatKind(s.kind) ? [{ ...p, kind: s.kind }] : []; }) : null;
  return (
    <>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow"><Icon name="home" size={16} /> 집·자리</span><h1 style={{ fontSize: 22 }}>교실 자리와 주거비</h1>
          <p className="muted">학생은 첫 저축을 하면 바로(늦어도 2주차 화요일) 집·자리 메뉴가 열려요. 자리가 있는 학생은 {ECONOMY.rentStartsWeek}주차 주급날부터 매주 주거비(세금)를 내요. 다른 자리로 옮기려면 신청하고, 자리 바꾸는 날에 자리 선점비를 내고 옮겨요. 처음 앉히는 것은 선생님이 아래 표에서 무료로 해요.</p></div></div>
        {teacher.startDate ? <div className="row" style={{ marginBottom: 8 }}><strong>🔄 자리 바꾸는 날</strong>
          {SEAT_CHANGE_WEEKS.map((w) => { const d = weekDates(teacher.startDate!, w).monday; return <span key={w} className={`pill ${d === change?.date ? "" : "pill--gray"}`}>{w}주차 {koreanDate(d)}{d < today ? " · 지남" : d === today ? " · 오늘" : ""}</span>; })}
        </div> : null}
        <div className="row">
          <span className="pill pill--gray">🏛️ 주거비(세금) {won(ECONOMY.weeklyRent)}/주 · 모든 자리 같음</span>
          <span className="pill pill--sun">🎟️ 자리 선점비 {won(ECONOMY.seatClaimFee)} · 학생이 신청해서 옮길 때 한 번</span>
          <span className="pill">모인 세금 {won(tax.rent)} · 선점비 {won(tax.seatFee)}</span>
          <span className="pill">자리 {seatList.length}개 · 배정 {seated.size}명</span>
          {waitingSeat && seatList.length ? <span className="pill pill--sun">자리 없는 학생 {waitingSeat}명</span> : null}
        </div>
      </section>

      {requests.length ? (
        <section className="card stack">
          <div><span className="eyebrow">자리 신청</span><h2>확인 기다리는 신청 {requests.length}건</h2><p className="muted">확인해 두면 자리 바꾸는 날에 한꺼번에 옮겨져요.</p></div>
          {requests.map((r) => (
            <div key={r.id} className="submission">
              <span><strong>{r.studentNumber}. {r.studentName}</strong> → {r.seatLabel} (지금 현금 {won(r.cash)}{r.prepaid ? " · 선점비 미리 냄" : r.cash < ECONOMY.seatClaimFee ? " · 선점비 부족" : ""}){r.taken && r.taken !== r.studentId ? " · 지금 앉은 친구는 무작위로 옮겨요" : ""}</span>
              <ActionForm action={seatRequestReviewAction} inline>
                <input type="hidden" name="requestId" value={r.id} />
                <button className="btn btn--small" name="decision" value="approve">자리 바꾸는 날에 옮기기</button>
                <button className="btn btn--small btn--ghost" name="decision" value="reject">돌려보내기</button>
              </ActionForm>
            </div>
          ))}
        </section>
      ) : null}

      {reserved.length ? (
        <section className="card stack">
          <div><span className="eyebrow">다음 자리 바꾸는 날에 이동</span><h2>옮기기로 한 학생 {reserved.length}명</h2><p className="muted">자리를 바꿀 때 선점비 {won(ECONOMY.seatClaimFee)}을 받고 새 자리로 먼저 옮겨요. 그때 현금이 모자라면 이동은 취소돼요.</p></div>
          {reserved.map((r) => (
            <div key={r.id} className="submission">
              <span><strong>{r.studentNumber}. {r.studentName}</strong> → {r.seatLabel} (선점비 {r.prepaid ? "미리 냄" : won(ECONOMY.seatClaimFee)})</span>
              <ActionForm action={seatRequestReviewAction} inline confirm={`${r.studentName} 학생의 자리 이동 예약을 취소할까요?`}>
                <input type="hidden" name="requestId" value={r.id} />
                <button className="btn btn--small btn--ghost" name="decision" value="reject">이동 취소</button>
              </ActionForm>
            </div>
          ))}
        </section>
      ) : null}

      <section className="card stack">
        <div><span className="eyebrow">배치도</span><h2 style={{ fontSize: 19 }}>교실 모양 그대로 자리 만들기</h2>
          <p className="muted">교실 모양대로 칸을 눌러 자리를 놓아요. 종류(창가·뒷자리 등)는 위치 표시일 뿐이고, 주거비(세금)는 모든 자리가 {won(ECONOMY.weeklyRent)}으로 같아요.</p></div>
        <LayoutBuilder current={current} occupied={seated.size} />
      </section>

      <details className="card">
        <summary><strong>다른 방법으로 자리 만들기</strong> <span className="muted">(배치도 없이 목록으로)</span></summary>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <section className="card stack">
          <div><span className="eyebrow">자리 만들기</span><h2 style={{ fontSize: 19 }}>종류별 개수로 만들기</h2><p className="muted">&lsquo;기본 1, 기본 2…&rsquo;처럼 이름을 붙여 만들어요.</p></div>
          <ActionForm action={createSeatsAction} className="stack">
            <input type="hidden" name="mode" value="counts" />
            <div className="field-row">
              {Object.entries(SEAT_KINDS).map(([key, k]) => (
                <label key={key} className="field"><span>{k.label}</span><input className="input" type="number" name={key} min={0} max={40} defaultValue={0} /></label>
              ))}
            </div>
            <button className="btn">자리 만들기</button>
          </ActionForm>
        </section>
        <section className="card stack">
          <div><span className="eyebrow">자리 만들기</span><h2 style={{ fontSize: 19 }}>이름으로 만들기</h2><p className="muted">한 줄에 하나. 끝에 종류(기본자리·창가자리·넓은자리)를 적으면 그 종류로 만들어요.</p></div>
          <ActionForm action={createSeatsAction} className="stack">
            <input type="hidden" name="mode" value="lines" />
            <textarea className="textarea" name="lines" rows={4} placeholder={"1분단 앞 창가자리\n1분단 뒤\n2분단 앞 넓은자리"} />
            <button className="btn btn--ghost">이 이름으로 만들기</button>
          </ActionForm>
        </section>
      </div>
      </details>

      <section className="card">
        <div className="card-title"><div><span className="eyebrow">자리 배치</span><h2>우리 반 자리 {seatList.length}개</h2>
          <p className="muted">🎟️ 표시는 선점비를 내고 옮겨 온 자리예요. 자리를 바꿔도 그대로 남아요.</p></div>
          {seatList.length ? (
            <ActionForm action={changeSeatsAction} inline confirm={`${reserved.length ? `옮기기로 한 ${reserved.length}명을 먼저 옮기고, ` : ""}이미 선점한 ${claimedCount}명은 그대로 두고, 나머지 학생을 무작위로 앉힐까요? 지금 자리는 바뀌어요.`}>
              <button className="btn" disabled={!change?.isToday}>🎲 자리 바꾸기</button>
            </ActionForm>
          ) : null}
        </div>
        {change?.isToday ? null : <p className="muted">{change ? `자리 바꾸기 단추는 ${change.week}주차 ${koreanDate(change.date)}에 켜져요.` : "자리 바꾸기 세 번이 모두 끝났어요."}</p>}
        {mapped ? (
          <ClassroomMap seats={seatList} label="지금 자리 배치" teacherSeat={teacherSeat ? (
            <div className={`map-seat map-seat--teacher${teacherSeat.occupantId ? "" : " map-seat--empty"}`}><small>{teacherSeat.label}</small><strong>{teacherSeat.occupantName ?? "빈 자리"}</strong></div>
          ) : null} render={(seat) => (
            <div className={`map-seat map-seat--${seat.kind}${seat.occupantId ? "" : " map-seat--empty"}`}>
              <small>{seat.label}</small>
              <strong>{seat.occupantName ?? (seat.held ? "비워 둠" : "빈 자리")}</strong>
              <small>{seat.claimed ? "🎟️ 선점" : isSeatKind(seat.kind) ? SEAT_KINDS[seat.kind].label : ""}</small>
            </div>
          )} />
        ) : null}
        {seatList.length ? (
          <div className="row" style={{ margin: "12px 0" }}>
            {!teacherSeat ? <ActionForm action={teacherSeatAction} inline><button className="btn btn--ghost btn--small">🪑 칠판 왼쪽에 선생님 옆자리 놓기</button></ActionForm>
              : <span className="muted">🪑 선생님 옆자리는 <Link href="/t/conduct">생활 규칙</Link>에서 옮겨 앉혀요. 학생이 신청하거나 무작위로 앉지 않아요.</span>}
            {teacherSeat && !teacherSeat.occupantId ? (
              <ActionForm action={seatAdminAction} inline confirm="선생님 옆자리를 치울까요?">
                <input type="hidden" name="op" value="delete" /><input type="hidden" name="seatId" value={teacherSeat.id} />
                <button className="btn btn--ghost btn--small">치우기</button>
              </ActionForm>
            ) : null}
          </div>
        ) : null}
        {seatList.length ? (
          <div className="table-wrap">
            <div className="table-wrap"><table className="table">
              <caption className="muted" style={{ captionSide: "top", textAlign: "left", paddingBottom: 8 }}>처음 앉힐 때나 꼭 필요할 때는 여기서 바로 배정할 수 있어요. 학생 신청은 자리 바꾸는 날에 옮겨요.</caption>
              <thead><tr><th>자리</th><th>위치 종류</th><th>앉은 학생</th><th /></tr></thead>
              <tbody>
                {seatList.map((seat) => (
                  <tr key={seat.id}>
                    <td><strong>{seat.label}</strong></td>
                    <td>
                      <ActionForm action={seatAdminAction} inline>
                        <input type="hidden" name="op" value="kind" /><input type="hidden" name="seatId" value={seat.id} />
                        <select className="input input--small" name="kind" defaultValue={seat.kind} aria-label={`${seat.label} 종류`}>
                          {Object.entries(SEAT_KINDS).map(([key, k]) => <option key={key} value={key}>{k.label}</option>)}
                        </select>
                        <button className="btn btn--ghost btn--small">바꾸기</button>
                      </ActionForm>
                    </td>
                    <td>
                      <ActionForm action={seatAdminAction} inline>
                        <input type="hidden" name="op" value="assign" /><input type="hidden" name="seatId" value={seat.id} />
                        <select className="input input--small" name="studentId" defaultValue={seat.occupantId ?? ""} aria-label={`${seat.label}에 앉을 학생`}>
                          <option value="">(빈 자리)</option>
                          {seat.occupantId ? <option value={seat.occupantId}>{seat.occupantNumber}. {seat.occupantName}</option> : null}
                          {unseated.map((s) => <option key={s.id} value={s.id}>{s.number}. {s.name}</option>)}
                          {students.filter((s) => seated.has(s.id) && s.id !== seat.occupantId).map((s) => <option key={s.id} value={s.id}>{s.number}. {s.name} (옮기기)</option>)}
                        </select>
                        <button className="btn btn--ghost btn--small">배정</button>
                      </ActionForm>
                    </td>
                    <td>
                      {seat.occupantId ? null : (
                        <ActionForm action={seatAdminAction} inline confirm={`${seat.label} 자리를 지울까요?`}>
                          <input type="hidden" name="op" value="delete" /><input type="hidden" name="seatId" value={seat.id} />
                          <button className="btn btn--danger btn--small">지우기</button>
                        </ActionForm>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        ) : <p className="muted">아직 자리가 없어요. 위에서 만들어 주세요.</p>}
      </section>
    </>
  );
}
