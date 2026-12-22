// 교실 배치도: 칠판을 위에 두고 자리를 실제 위치에 놓는다. 자리 없는 칸은 좁은 통로로 그린다.
import type { ReactNode } from "react";
import { seatPosition } from "@/lib/odyssey/seat-layout.ts";

type Placed = { id: string; sortOrder: number };

/** 모든 자리에 위치가 있을 때만 배치도로 그린다 */
export function hasLayout(seats: Placed[]) {
  return seats.length > 0 && seats.every((s) => seatPosition(s.sortOrder));
}

export function ClassroomMap<T extends Placed>({ seats, render, label, teacherSeat }: { seats: T[]; render: (seat: T) => ReactNode; label: string; teacherSeat?: ReactNode }) {
  const placed = seats.map((s) => ({ seat: s, pos: seatPosition(s.sortOrder)! }));
  const rows = Math.max(...placed.map((p) => p.pos.row));
  const cols = Math.max(...placed.map((p) => p.pos.col));
  const used = new Set(placed.map((p) => p.pos.col));
  const template = Array.from({ length: cols }, (_, i) => (used.has(i + 1) ? "minmax(0, 1fr)" : "clamp(6px, 2vw, 20px)")).join(" ");
  return (
    <div className="classroom" role="group" aria-label={label}>
      {teacherSeat ? <div className="classroom-front">{teacherSeat}<div className="classroom-board">칠판</div></div> : <div className="classroom-board">칠판</div>}
      <div className="classroom-room">
        <span className="classroom-side">바깥 창문</span>
        <div className="classroom-grid" style={{ gridTemplateColumns: template, gridTemplateRows: `repeat(${rows}, auto)` }}>
          {placed.map(({ seat, pos }) => (
            <div key={seat.id} className="classroom-cell" style={{ gridRow: pos.row, gridColumn: pos.col }}>{render(seat)}</div>
          ))}
        </div>
        <span className="classroom-side">복도</span>
      </div>
      <div className="classroom-back">교실 뒤쪽</div>
    </div>
  );
}
