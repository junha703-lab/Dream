"use client";
// 교사용 배치도 만들기: 칸을 누를 때마다 빈칸 → 기본 → 창가 → 뒷자리 → 넓은 자리 → 빈칸으로 바뀐다.
import { useState } from "react";
import { SEAT_KINDS, type SeatKind } from "@/lib/odyssey/config.ts";
import { CLASSROOM_PRESET, LAYOUT, layoutOrder, type LayoutCell } from "@/lib/odyssey/seat-layout.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { seatLayoutAction } from "../../actions.ts";

const CYCLE: (SeatKind | null)[] = [null, ...(Object.keys(SEAT_KINDS) as SeatKind[])];

export function LayoutBuilder({ current, occupied }: { current: LayoutCell[] | null; occupied: number }) {
  const [cells, setCells] = useState<Map<number, SeatKind>>(() => toMap(current ?? CLASSROOM_PRESET));
  const list: LayoutCell[] = [...cells].map(([order, kind]) => ({ row: Math.floor(order / LAYOUT.base), col: order % LAYOUT.base, kind })).sort((a, b) => layoutOrder(a.row, a.col) - layoutOrder(b.row, b.col));
  const rent = list.reduce((sum, c) => sum + SEAT_KINDS[c.kind].rent, 0);

  const cycle = (row: number, col: number) => setCells((prev) => {
    const next = new Map(prev);
    const key = layoutOrder(row, col);
    const kind = CYCLE[(CYCLE.indexOf(prev.get(key) ?? null) + 1) % CYCLE.length];
    if (kind) next.set(key, kind); else next.delete(key);
    return next;
  });

  return (
    <div className="stack">
      <div className="classroom classroom--builder" role="group" aria-label="배치도 만들기">
        <div className="classroom-board">칠판</div>
        <div className="classroom-room">
          <span className="classroom-side">바깥 창문</span>
          <div className="classroom-grid" style={{ gridTemplateColumns: `repeat(${LAYOUT.cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: LAYOUT.rows * LAYOUT.cols }, (_, i) => {
              const row = Math.floor(i / LAYOUT.cols) + 1, col = (i % LAYOUT.cols) + 1;
              const kind = cells.get(layoutOrder(row, col));
              return (
                <button key={i} type="button" className={`layout-cell${kind ? ` layout-cell--${kind}` : ""}`} onClick={() => cycle(row, col)}
                  aria-label={`${row}줄 ${col}칸: ${kind ? SEAT_KINDS[kind].label : "빈칸"}`}>
                  {kind ? <><span aria-hidden="true">{SEAT_KINDS[kind].icon}</span><small>{SEAT_KINDS[kind].label.replace(" 자리", "")}</small></> : <small>+</small>}
                </button>
              );
            })}
          </div>
          <span className="classroom-side">복도</span>
        </div>
        <div className="classroom-back">교실 뒤쪽</div>
      </div>
      <p className="muted">칸을 누를 때마다 빈칸 → 기본 → 창가 → 뒷자리 → 넓은 자리로 바뀌어요. 자리 {list.length}개 · 모두 차면 한 주 주거비 {rent.toLocaleString()}꿈</p>
      <div className="row">
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setCells(toMap(CLASSROOM_PRESET))}>6학년 1반 배치 불러오기</button>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setCells(new Map())}>모두 비우기</button>
      </div>
      <ActionForm action={seatLayoutAction} className="stack" confirm="지금 있는 자리를 모두 지우고 이 배치도대로 새로 만들까요?">
        <input type="hidden" name="cells" value={JSON.stringify(list)} />
        <button className="btn" disabled={!list.length || occupied > 0}>이 배치도로 자리 만들기</button>
        {occupied > 0 ? <p className="muted">학생이 앉아 있는 자리가 {occupied}개 있어서 배치도를 바꿀 수 없어요. 먼저 아래 표에서 자리를 비워 주세요.</p> : null}
      </ActionForm>
    </div>
  );
}

function toMap(cells: LayoutCell[]) {
  return new Map(cells.map((c) => [layoutOrder(c.row, c.col), c.kind] as const));
}
