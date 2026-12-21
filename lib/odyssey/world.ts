// 4단계 규칙: 마이룸 소품, 캐릭터 모습, 공동체기금. 순수 함수라 DB 없이 테스트한다.
import type { Check } from "./life.ts";

// ── 마이룸 ────────────────────────────────────────────

export const ROOM_SLOTS = { wall: "벽", floor: "바닥", desk: "책상", chair: "의자", large: "큰 가구", decor: "소품" } as const;
export type RoomSlot = keyof typeof ROOM_SLOTS;

/** 소품은 사지 않는다. 저축이 이 금액에 닿으면 열리고, 나중에 돈을 찾아도 그대로 남는다. */
export const ROOM_ITEMS = [
  { key: "wall_basic", name: "밝은 벽지", slot: "wall", required: 0, icon: "🌤️" },
  { key: "wall_nature", name: "숲빛 벽지", slot: "wall", required: 4000, icon: "🌿" },
  { key: "floor_basic", name: "포근한 바닥", slot: "floor", required: 0, icon: "🟫" },
  { key: "rug", name: "포근한 러그", slot: "floor", required: 2000, icon: "🟣" },
  { key: "desk_basic", name: "나의 책상", slot: "desk", required: 0, icon: "✏️" },
  { key: "digital_desk", name: "디지털 작업대", slot: "desk", required: 3000, icon: "💻" },
  { key: "stool_basic", name: "동그란 의자", slot: "chair", required: 0, icon: "🪑" },
  { key: "chair_reading", name: "독서 의자", slot: "chair", required: 2000, icon: "📖" },
  { key: "bookshelf", name: "원목 책장", slot: "large", required: 3000, icon: "📚" },
  { key: "maker_shelf", name: "메이커 공구함", slot: "large", required: 3000, icon: "🧰" },
  { key: "plant", name: "초록 화분", slot: "decor", required: 1000, icon: "🪴" },
] as const satisfies readonly { key: string; name: string; slot: RoomSlot; required: number; icon: string }[];
export type RoomItem = (typeof ROOM_ITEMS)[number];
export type RoomItemKey = RoomItem["key"];

export function roomItem(key: string): RoomItem | undefined {
  return ROOM_ITEMS.find((i) => i.key === key);
}

/** 지금 방 모습. 고르지 않은 자리는 기본 소품(기본이 없으면 비움), 알 수 없는 값은 무시 */
export function roomLook(saved: { slot: string; itemKey: string }[]): Partial<Record<RoomSlot, RoomItemKey>> {
  const look: Partial<Record<RoomSlot, RoomItemKey>> = {};
  for (const item of ROOM_ITEMS) if (item.required === 0) look[item.slot] = item.key;
  for (const row of saved) {
    const item = roomItem(row.itemKey);
    if (item && item.slot === row.slot) look[item.slot] = item.key;
  }
  return look;
}

export function checkEquip(key: string, bestSavings: number): Check {
  const item = roomItem(key);
  if (!item) return { ok: false, message: "소품을 다시 골라 주세요." };
  if (bestSavings < item.required) return { ok: false, message: `저축이 ${item.required.toLocaleString("ko-KR")}꿈에 닿으면 열려요.` };
  return { ok: true };
}

/** 다음에 열릴 소품 */
export function nextRoomItem(bestSavings: number): RoomItem | null {
  return ROOM_ITEMS.filter((i) => i.required > bestSavings).sort((a, b) => a.required - b.required)[0] ?? null;
}

// ── 캐릭터 ────────────────────────────────────────────

export const AVATAR_HAIR = {
  short: "단정한 머리", wave: "웨이브", bob: "단발", spiky: "활동적인 머리",
  long: "긴 생머리", ponytail: "포니테일", bun: "똥머리", buzz: "짧은 스포츠",
} as const;
export const AVATAR_BACKGROUND = {
  sky: { label: "맑은 하늘", color: "#cfeafb" }, violet: { label: "보랏빛 탐험", color: "#ddd3f7" }, forest: { label: "초록 숲", color: "#cdebd5" },
  sunset: { label: "노을", color: "#ffd9bf" }, maker: { label: "메이커실", color: "#f3e3b8" },
  ocean: { label: "깊은 바다", color: "#7fb4e6" }, mint: { label: "민트", color: "#bff0e3" }, rose: { label: "벚꽃", color: "#f8cfe0" },
} as const;
export type AvatarHair = keyof typeof AVATAR_HAIR;
export type AvatarBackground = keyof typeof AVATAR_BACKGROUND;
export const isHair = (v: string): v is AvatarHair => Object.hasOwn(AVATAR_HAIR, v);
export const isBackground = (v: string): v is AvatarBackground => Object.hasOwn(AVATAR_BACKGROUND, v);

/** 머리 모양 말고도 고를 수 있는 것들. 첫 값이 기본값이다. */
export const AVATAR_PARTS = {
  hc: { label: "머리 색", options: {
    dark: { label: "흑갈색", color: "#3a2c28" }, black: { label: "검정", color: "#1e1a1a" }, brown: { label: "갈색", color: "#6b4430" },
    chestnut: { label: "밤색", color: "#8a4b2d" }, ash: { label: "애쉬", color: "#7c7f86" }, navy: { label: "남색", color: "#2c3e66" },
  } },
  sk: { label: "피부", options: {
    s2: { label: "밝은 살구", color: "#f2cdb0" }, s1: { label: "아주 밝은", color: "#f8dcc6" }, s3: { label: "따뜻한", color: "#e2b08a" }, s4: { label: "구릿빛", color: "#c48a62" },
  } },
  ey: { label: "눈", options: { round: { label: "동글" }, smile: { label: "웃는 눈" }, sharp: { label: "또렷" }, calm: { label: "차분" } } },
  mo: { label: "표정", options: { smile: { label: "미소" }, grin: { label: "활짝" }, calm: { label: "담담" }, wow: { label: "놀람" } } },
  ou: { label: "옷 색", options: {
    sea: { label: "청록", color: "#2f6f86" }, navy: { label: "남색", color: "#2b3f73" }, forest: { label: "숲", color: "#2f6b4a" },
    maroon: { label: "자주", color: "#7a2f45" }, purple: { label: "보라", color: "#5b3f8f" }, mustard: { label: "겨자", color: "#a7791d" }, charcoal: { label: "차콜", color: "#3b424c" },
  } },
  ac: { label: "소품", options: { none: { label: "없음" }, glasses: { label: "동그란 안경" }, pin: { label: "별 머리핀" }, headphones: { label: "헤드폰" }, bandage: { label: "반창고" }, scarf: { label: "목도리" } } },
} as const;
export type AvatarPart = keyof typeof AVATAR_PARTS;
export const AVATAR_PART_KEYS = Object.keys(AVATAR_PARTS) as AvatarPart[];
export type AvatarLook = { hair: AvatarHair } & { [K in AvatarPart]: string };

const partDefault = (part: AvatarPart) => Object.keys(AVATAR_PARTS[part].options)[0];
export const DEFAULT_LOOK: AvatarLook = { hair: "short", ...Object.fromEntries(AVATAR_PART_KEYS.map((p) => [p, partDefault(p)])) } as AvatarLook;

/**
 * 캐릭터 모습은 avatar_hair 칸 하나에 담는다: "bob" 또는 "bob;hc=brown;ey=smile".
 * 기본값과 같은 부분은 적지 않아서, 예전 값("bob")도 그대로 읽힌다. 알 수 없는 값은 기본값으로.
 */
export function parseLook(raw: string | null | undefined): AvatarLook {
  const [hair, ...rest] = String(raw ?? "").split(";");
  const look: AvatarLook = { ...DEFAULT_LOOK, hair: isHair(hair) ? hair : "short" };
  for (const pair of rest) {
    const [k, v] = pair.split("=");
    if ((AVATAR_PART_KEYS as string[]).includes(k) && Object.hasOwn(AVATAR_PARTS[k as AvatarPart].options, v)) look[k as AvatarPart] = v;
  }
  return look;
}

export function encodeLook(look: AvatarLook): string {
  return [look.hair, ...AVATAR_PART_KEYS.filter((p) => look[p] !== DEFAULT_LOOK[p]).map((p) => `${p}=${look[p]}`)].join(";");
}

/** 저장할 수 있는 모습인지 확인하고 표준 모양으로. 하나라도 모르는 값이 있으면 null */
export function normalizeLook(raw: string): string | null {
  if (raw.length > 120) return null;
  const [hair, ...rest] = raw.split(";");
  if (!isHair(hair)) return null;
  const seen = new Set<string>();
  for (const pair of rest) {
    const [k, v, extra] = pair.split("=");
    if (extra !== undefined || seen.has(k) || !(AVATAR_PART_KEYS as string[]).includes(k) || !Object.hasOwn(AVATAR_PARTS[k as AvatarPart].options, v)) return null;
    seen.add(k);
  }
  return encodeLook(parseLook(raw));
}

export function partColor(part: "hc" | "sk" | "ou", key: string): string {
  const options = AVATAR_PARTS[part].options as Record<string, { color: string }>;
  return (options[key] ?? options[partDefault(part)]).color;
}

// ── 공동체기금 ────────────────────────────────────────

export const DONATION = { amounts: [100, 300, 500], minTarget: 1000, maxTarget: 100000, targetUnit: 100, maxMinDonations: 10, defaultMinDonations: 2, suggestedPerStudent: 400 } as const;

export type GoalInput = { title: string; description: string; target: number; minDonations: number };

export function checkGoal(input: GoalInput): Check {
  const title = input.title.trim(); const description = input.description.trim();
  if (title.length < 2 || title.length > 40) return { ok: false, message: "목표 이름은 2~40글자로 적어 주세요." };
  if (description.length < 5 || description.length > 300) return { ok: false, message: "목표 설명은 5~300글자로 적어 주세요." };
  if (!Number.isInteger(input.target) || input.target < DONATION.minTarget || input.target > DONATION.maxTarget || input.target % DONATION.targetUnit) {
    return { ok: false, message: `목표 금액은 ${DONATION.minTarget.toLocaleString("ko-KR")}~${DONATION.maxTarget.toLocaleString("ko-KR")}꿈, ${DONATION.targetUnit}꿈 단위로 정해 주세요.` };
  }
  if (!Number.isInteger(input.minDonations) || input.minDonations < 1 || input.minDonations > DONATION.maxMinDonations) return { ok: false, message: `참여 횟수는 1~${DONATION.maxMinDonations}번으로 정해 주세요.` };
  return { ok: true };
}

export function checkDonation(amount: number, cash: number): Check {
  if (!(DONATION.amounts as readonly number[]).includes(amount)) return { ok: false, message: "보탤 금액을 골라 주세요." };
  if (amount > cash) return { ok: false, message: "가진 현금보다 많이 보탤 수 없어요." };
  return { ok: true };
}

/** 목표 금액을 채우고, 사용 중인 모든 학생이 정한 횟수만큼 참여하면 달성 */
export function goalReached(input: { target: number; total: number; minDonations: number; countsPerActiveStudent: number[] }): boolean {
  return input.total >= input.target && input.countsPerActiveStudent.length > 0 && input.countsPerActiveStudent.every((n) => n >= input.minDonations);
}
