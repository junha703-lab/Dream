// 2단계 생활 규칙: 자리·주거비, 일자리 공고. 순수 함수라 DB 없이 테스트한다.
import { COMPETENCIES, POSTING, SEAT_KINDS, isSeatKind, isWorldKey, type SeatKind } from "./config.ts";

export type Check = { ok: true } | { ok: false; message: string };

/** "창가 1 window"처럼 한 줄에 자리 하나. 종류를 안 적으면 기본 자리. 한글 종류 이름도 받는다 */
export function parseSeatLines(text: string): { seats: { label: string; kind: SeatKind }[]; invalid: string[] } {
  const byKoreanName = new Map(Object.entries(SEAT_KINDS).map(([key, v]) => [v.label.replace(/\s/g, ""), key as SeatKind]));
  const seats: { label: string; kind: SeatKind }[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split(/[\s,\t]+/);
    const last = parts.at(-1) ?? "";
    let kind: SeatKind = "standard";
    if (parts.length > 1 && (isSeatKind(last) || byKoreanName.has(last))) {
      kind = isSeatKind(last) ? last : byKoreanName.get(last)!;
      parts.pop();
    }
    const label = parts.join(" ").slice(0, 20);
    if (!label || seen.has(label)) { invalid.push(line); continue; }
    seen.add(label);
    seats.push({ label, kind });
  }
  return { seats, invalid };
}

/** 자리 종류별로 개수를 정하면 "창가 1, 창가 2…"처럼 이름을 만든다 */
export function generateSeats(counts: Partial<Record<SeatKind, number>>, existing: Set<string>): { label: string; kind: SeatKind }[] {
  const out: { label: string; kind: SeatKind }[] = [];
  for (const [kind, info] of Object.entries(SEAT_KINDS) as [SeatKind, (typeof SEAT_KINDS)[SeatKind]][]) {
    const want = Math.max(0, Math.min(40, Math.floor(counts[kind] ?? 0)));
    const prefix = info.label.replace(" 자리", "");
    let n = 1;
    while (out.filter((s) => s.kind === kind).length < want) {
      const label = `${prefix} ${n}`;
      if (!existing.has(label)) out.push({ label, kind });
      n += 1;
    }
  }
  return out;
}

export type PostingInput = { title: string; description: string; reward: number; capacity: number; worldKey: string; competencies: Record<string, number> };

export function checkPosting(input: PostingInput): Check {
  const title = input.title.trim();
  if (title.length < 2 || title.length > 40) return { ok: false, message: "공고 이름은 2~40글자로 적어 주세요." };
  if (input.description.trim().length < 5 || input.description.trim().length > 300) return { ok: false, message: "할 일 설명은 5~300글자로 적어 주세요." };
  if (!(POSTING.rewards as readonly number[]).includes(input.reward)) {
    return { ok: false, message: `공고 보수는 ${POSTING.rewards.join("·")}꿈 중에서 골라 주세요.` };
  }
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > POSTING.maxCapacity) return { ok: false, message: `모집 인원은 1~${POSTING.maxCapacity}명이에요.` };
  if (!isWorldKey(input.worldKey)) return { ok: false, message: "어느 직업 세계의 일인지 골라 주세요." };
  const keys = Object.keys(input.competencies);
  const known = new Set<string>(COMPETENCIES.map((c) => c.key));
  if (!keys.length) return { ok: false, message: "이 일로 기를 수 있는 역량을 하나 이상 골라 주세요." };
  if (keys.some((k) => !known.has(k))) return { ok: false, message: "역량을 다시 골라 주세요." };
  return { ok: true };
}

/** 인원을 따로 정하지 않는 공고를 고른 학생에게 보낼 때, 고른 학생이 모두 맡을 수 있게 자리를 늘린다 */
export const roomFor = (capacity: number, targets: readonly string[]) => Math.min(POSTING.maxCapacity, Math.max(capacity, new Set(targets).size));

/** 지금 남은 자리: 수행 중·확인 대기·완료한 사람을 뺀다(취소한 사람은 빼지 않음) */
export function slotsLeft(capacity: number, taken: number): number {
  return Math.max(0, capacity - taken);
}

export type ApplyContext = {
  postingOpen: boolean;
  slotsLeft: number;
  alreadyApplied: boolean;
  activeCount: number;
  /** 오늘 새로 맡은 공고가 있다(그만둔 것은 세지 않는다) */
  tookToday: boolean;
  phase: "before" | "sailing" | "finished";
  weekend: boolean;
};

export function checkApply(ctx: ApplyContext): Check {
  if (ctx.phase === "before") return { ok: false, message: "아직 출항 전이에요." };
  if (ctx.phase === "finished") return { ok: false, message: "항해가 끝났어요." };
  if (ctx.weekend) return { ok: false, message: "주말은 정박일이에요. 공고 지원은 학교에 오는 날 해요." };
  if (!ctx.postingOpen) return { ok: false, message: "마감된 공고예요." };
  if (ctx.alreadyApplied) return { ok: false, message: "이미 지원한 공고예요." };
  if (ctx.slotsLeft <= 0) return { ok: false, message: "모집 인원이 다 찼어요." };
  if (ctx.tookToday) return { ok: false, message: "공고는 하루에 하나만 맡아요. 맡은 공고를 그만두면 다른 공고를 고를 수 있어요." };
  if (ctx.activeCount >= POSTING.maxActivePerStudent) return { ok: false, message: `공고는 한 번에 ${POSTING.maxActivePerStudent}개까지 맡을 수 있어요. 맡은 일을 먼저 끝내 주세요.` };
  return { ok: true };
}
