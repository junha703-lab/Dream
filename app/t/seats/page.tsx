import { requireTeacher } from "@/lib/server/session.ts";
import { classSeats, pendingSeatRequests } from "@/lib/server/services/life.ts";
import { roster } from "@/lib/server/services/teacher.ts";
import { ECONOMY, SEAT_KINDS, isSeatKind, won } from "@/lib/odyssey/config.ts";
import { createSeatsAction, seatAdminAction, seatRequestReviewAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { Icon } from "../../_components/icon.tsx";
import { ClassroomMap, hasLayout } from "../../_components/classroom-map.tsx";
import { seatPosition } from "@/lib/odyssey/seat-layout.ts";
import { LayoutBuilder } from "./layout-builder.tsx";

export default async function SeatsPage() {
  const { db, teacher } = await requireTeacher();
  const [seatList, requests, reserved, students] = await Promise.all([classSeats(db, teacher.classId), pendingSeatRequests(db, teacher.classId), pendingSeatRequests(db, teacher.classId, "reserved"), roster(db, teacher.classId)]);
  const seated = new Set(seatList.map((s) => s.occupantId).filter(Boolean));
  const unseated = students.filter((s) => s.status === "active" && !seated.has(s.id));
  const mapped = hasLayout(seatList);
  const current = mapped ? seatList.flatMap((s) => { const p = seatPosition(s.sortOrder); return p && isSeatKind(s.kind) ? [{ ...p, kind: s.kind }] : []; }) : null;
  return (
    <>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow"><Icon name="home" size={16} /> 집·자리</span><h1 style={{ fontSize: 22 }}>교실 자리와 주거비</h1>
          <p className="muted">학생은 첫 저축을 하면(빨라도 D8, 늦어도 D10) 집·자리 메뉴가 열리고, 빈 자리를 신청할 수 있어요. 주거비는 {ECONOMY.rentStartsWeek}주차 금요일 정산부터 나가요. 자리를 하나도 만들지 않으면 주거비 없이 운영돼요.</p></div></div>
        <div className="row">
          {Object.values(SEAT_KINDS).map((k) => <span key={k.label} className="pill pill--gray">{k.icon} {k.label} {won(k.rent)}/주</span>)}
          <span className="pill">자리 {seatList.length}개 · 배정 {seated.size}명</span>
          {unseated.length && seatList.length ? <span className="pill pill--sun">자리 없는 학생 {unseated.length}명</span> : null}
        </div>
      </section>

      {requests.length ? (
        <section className="card stack">
          <div><span className="eyebrow">자리 신청</span><h2>확인 기다리는 신청 {requests.length}건</h2><p className="muted">자리 이동은 금요일 주급 정산 때 한꺼번에 해요. 확인해 두면 정산할 때 옮겨져요.</p></div>
          {requests.map((r) => (
            <div key={r.id} className="submission">
              <span><strong>{r.studentNumber}. {r.studentName}</strong> → {r.seatLabel} ({isSeatKind(r.seatKind) ? SEAT_KINDS[r.seatKind].label : r.seatKind}, {won(r.rent)}/주){r.taken && r.taken !== r.studentId ? " · 이미 누가 앉음" : ""}</span>
              <ActionForm action={seatRequestReviewAction} inline>
                <input type="hidden" name="requestId" value={r.id} />
                <button className="btn btn--small" name="decision" value="approve">금요일에 옮기기</button>
                <button className="btn btn--small btn--ghost" name="decision" value="reject">돌려보내기</button>
              </ActionForm>
            </div>
          ))}
        </section>
      ) : null}

      {reserved.length ? (
        <section className="card stack">
          <div><span className="eyebrow">다음 정산 때 이동</span><h2>금요일에 옮길 학생 {reserved.length}명</h2><p className="muted">이번 주 주거비는 지금 자리로 내고, 정산이 끝나면 새 자리로 옮겨요.</p></div>
          {reserved.map((r) => (
            <div key={r.id} className="submission">
              <span><strong>{r.studentNumber}. {r.studentName}</strong> → {r.seatLabel} ({won(r.rent)}/주)</span>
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
          <p className="muted">칠판에서 먼 뒷줄은 아이들이 좋아해서 주거비가 가장 비싼 ⭐ 뒷자리, 바깥 창문 쪽은 🪟 창가 자리로 시작해요. 칸을 눌러 바꿀 수 있어요.</p></div>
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
        <div className="card-title"><div><span className="eyebrow">자리 배치</span><h2>우리 반 자리 {seatList.length}개</h2></div></div>
        {mapped ? (
          <ClassroomMap seats={seatList} label="지금 자리 배치" render={(seat) => (
            <div className={`map-seat map-seat--${seat.kind}${seat.occupantId ? "" : " map-seat--empty"}`}>
              <small>{seat.label}</small>
              <strong>{seat.occupantName ?? "빈 자리"}</strong>
              <small>{isSeatKind(seat.kind) ? SEAT_KINDS[seat.kind].icon : ""} {won(seat.rent)}</small>
            </div>
          )} />
        ) : null}
        {seatList.length ? (
          <div className="table-wrap">
            <div className="table-wrap"><table className="table">
              <caption className="muted" style={{ captionSide: "top", textAlign: "left", paddingBottom: 8 }}>처음 앉힐 때나 꼭 필요할 때는 여기서 바로 배정할 수 있어요. 학생 신청은 금요일 정산 때 옮겨요.</caption>
              <thead><tr><th>자리</th><th>종류·주거비</th><th>앉은 학생</th><th /></tr></thead>
              <tbody>
                {seatList.map((seat) => (
                  <tr key={seat.id}>
                    <td><strong>{seat.label}</strong></td>
                    <td>
                      <ActionForm action={seatAdminAction} inline>
                        <input type="hidden" name="op" value="kind" /><input type="hidden" name="seatId" value={seat.id} />
                        <select className="input input--small" name="kind" defaultValue={seat.kind} aria-label={`${seat.label} 종류`}>
                          {Object.entries(SEAT_KINDS).map(([key, k]) => <option key={key} value={key}>{k.label} {won(k.rent)}</option>)}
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
