// 교실 배치도: 자리의 칠판 기준 위치(줄·칸)를 sort_order에 줄×100+칸으로 담는다(DB 변경 없이).
// 1줄이 칠판에 가장 가깝고, 1칸이 칠판을 바라볼 때 왼쪽이다.
import { isSeatKind, type SeatKind } from "./config.ts";

export const LAYOUT = { rows: 5, cols: 7, base: 100 } as const;
export type LayoutCell = { row: number; col: number; kind: SeatKind };

export const layoutOrder = (row: number, col: number) => row * LAYOUT.base + col;

export function seatPosition(sortOrder: number): { row: number; col: number } | null {
  const row = Math.floor(sortOrder / LAYOUT.base);
  const col = sortOrder % LAYOUT.base;
  if (row < 1 || row > LAYOUT.rows || col < 1 || col > LAYOUT.cols) return null;
  return { row, col };
}

/** "1줄 2번": 그 줄에서 왼쪽부터 몇 번째인지 */
export function layoutLabels(cells: LayoutCell[]): string[] {
  return cells.map((c) => {
    const n = cells.filter((o) => o.row === c.row && o.col <= c.col).length;
    return `${c.row}줄 ${n}번`;
  });
}

export function parseLayout(raw: string): { ok: true; cells: LayoutCell[] } | { ok: false; message: string } {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return { ok: false, message: "배치도를 읽을 수 없어요." }; }
  if (!Array.isArray(data) || !data.length) return { ok: false, message: "자리를 하나 이상 놓아 주세요." };
  if (data.length > 60) return { ok: false, message: "자리는 60개까지 만들 수 있어요." };
  const seen = new Set<number>();
  const cells: LayoutCell[] = [];
  for (const item of data) {
    const { row, col, kind } = (item ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(row) || !Number.isInteger(col) || typeof kind !== "string" || !isSeatKind(kind)) return { ok: false, message: "배치도를 읽을 수 없어요." };
    const r = row as number, c = col as number;
    if (r < 1 || r > LAYOUT.rows || c < 1 || c > LAYOUT.cols) return { ok: false, message: "배치도 밖에 놓인 자리가 있어요." };
    if (seen.has(layoutOrder(r, c))) return { ok: false, message: "같은 칸에 자리가 두 개 있어요." };
    seen.add(layoutOrder(r, c));
    cells.push({ row: r, col: c, kind });
  }
  cells.sort((x, y) => layoutOrder(x.row, x.col) - layoutOrder(y.row, y.col));
  return { ok: true, cells };
}

/** 6학년 1반 교실(왼쪽 바깥 창문, 오른쪽 복도). 종류는 위치 표시일 뿐 주거비는 모두 같다 */
export const CLASSROOM_PRESET: LayoutCell[] = [
  { row: 1, col: 1, kind: "window" }, { row: 1, col: 2, kind: "standard" }, { row: 1, col: 4, kind: "standard" }, { row: 1, col: 6, kind: "standard" }, { row: 1, col: 7, kind: "standard" },
  { row: 2, col: 1, kind: "window" }, { row: 2, col: 2, kind: "standard" }, { row: 2, col: 4, kind: "standard" }, { row: 2, col: 6, kind: "standard" }, { row: 2, col: 7, kind: "standard" },
  { row: 3, col: 2, kind: "back" }, { row: 3, col: 4, kind: "back" }, { row: 3, col: 6, kind: "back" },
];

/**
 * 무작위 자리 배치: 선점한 학생은 그대로 두고, 나머지 학생을 남은 자리에 무작위로 앉힌다.
 * 자리보다 학생이 많으면 남는 학생은 자리 없이 둔다. random은 테스트에서 바꿔 끼운다.
 */
export function shuffleSeating(seatIds: readonly string[], studentIds: readonly string[], random: () => number = Math.random): { seatId: string; studentId: string }[] {
  const shuffled = [...seatIds];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const people = [...studentIds];
  for (let i = people.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [people[i], people[j]] = [people[j], people[i]];
  }
  return people.slice(0, shuffled.length).map((studentId, i) => ({ seatId: shuffled[i], studentId }));
}
