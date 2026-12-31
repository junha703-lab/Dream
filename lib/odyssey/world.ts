// 4단계 규칙: 마이룸 소품, 캐릭터 모습, 공동체기금. 순수 함수라 DB 없이 테스트한다.
import type { Check } from "./life.ts";
import { levelForStage } from "./hero.ts";

// ── 마이룸 ────────────────────────────────────────────

export const ROOM_SLOTS = {
  desk: "책상과 컴퓨터", gear: "책상 위", chair: "의자", corner: "방 한쪽", large: "큰 가구", pet: "함께 사는 친구",
  decor: "바닥 소품", floor: "러그", art: "벽 장식", light: "조명", wall: "벽지",
} as const;
export type RoomSlot = keyof typeof ROOM_SLOTS;

/**
 * 소품은 세 가지다. 기본 소품(level·price 모두 0)은 처음부터, level이 있는 소품은 그 레벨이 되면 저절로 열리고,
 * price가 있는 멋진 소품은 번 꿈(현금)으로 한 번 사면 계속 내 것이다. 저축 금액과는 상관없다.
 */
export const ROOM_ITEMS = [
  { key: "desk_basic", name: "나의 책상", slot: "desk", level: 0, price: 0, icon: "✏️" },
  { key: "laptop", name: "노트북", slot: "desk", level: 3, price: 0, icon: "💻" },
  { key: "digital_desk", name: "게이밍 컴퓨터", slot: "desk", level: 0, price: 200, icon: "🖥️" },
  { key: "headset", name: "헤드셋", slot: "gear", level: 0, price: 60, icon: "🎧" },
  { key: "gamepad", name: "게임기", slot: "gear", level: 0, price: 80, icon: "🎮" },
  { key: "lamp", name: "스탠드 조명", slot: "gear", level: 2, price: 0, icon: "💡" },
  { key: "mic", name: "방송 마이크", slot: "gear", level: 0, price: 80, icon: "🎙️" },
  { key: "stool_basic", name: "동그란 의자", slot: "chair", level: 0, price: 0, icon: "🪑" },
  { key: "chair_reading", name: "독서 의자", slot: "chair", level: 5, price: 0, icon: "📖" },
  { key: "chair_gaming", name: "게이밍 의자", slot: "chair", level: 0, price: 120, icon: "💺" },
  { key: "mirror", name: "전신 거울", slot: "corner", level: 2, price: 0, icon: "🪞" },
  { key: "guitar", name: "통기타", slot: "corner", level: 0, price: 100, icon: "🎸" },
  { key: "hoop", name: "농구 골대", slot: "corner", level: 0, price: 120, icon: "🏀" },
  { key: "hanger", name: "옷걸이 행거", slot: "corner", level: 10, price: 0, icon: "👕" },
  { key: "bookshelf", name: "원목 책장", slot: "large", level: 4, price: 0, icon: "📚" },
  { key: "bed", name: "별무늬 침대", slot: "large", level: 0, price: 150, icon: "🛏️" },
  { key: "display", name: "피규어 장식장", slot: "large", level: 0, price: 150, icon: "🏆" },
  { key: "maker_shelf", name: "메이커 공구함", slot: "large", level: 12, price: 0, icon: "🧰" },
  { key: "cat", name: "고양이", slot: "pet", level: 0, price: 150, icon: "🐱" },
  { key: "dog", name: "강아지", slot: "pet", level: 0, price: 150, icon: "🐶" },
  { key: "robot", name: "꼬마 로봇", slot: "pet", level: 0, price: 200, icon: "🤖" },
  { key: "plant", name: "초록 화분", slot: "decor", level: 2, price: 0, icon: "🪴" },
  { key: "ball", name: "축구공", slot: "decor", level: 3, price: 0, icon: "⚽" },
  { key: "beanbag", name: "빈백 소파", slot: "decor", level: 0, price: 100, icon: "🛋️" },
  { key: "skateboard", name: "스케이트보드", slot: "decor", level: 0, price: 80, icon: "🛹" },
  { key: "floor_basic", name: "나무 바닥", slot: "floor", level: 0, price: 0, icon: "🟫" },
  { key: "rug", name: "포근한 러그", slot: "floor", level: 4, price: 0, icon: "🟣" },
  { key: "rug_soccer", name: "축구장 러그", slot: "floor", level: 9, price: 0, icon: "⚽" },
  { key: "rug_rainbow", name: "무지개 러그", slot: "floor", level: 14, price: 0, icon: "🌈" },
  { key: "art_map", name: "세계 지도", slot: "art", level: 3, price: 0, icon: "🗺️" },
  { key: "art_photos", name: "사진 줄", slot: "art", level: 6, price: 0, icon: "📷" },
  { key: "art_band", name: "공연 포스터", slot: "art", level: 11, price: 0, icon: "🎤" },
  { key: "art_neon", name: "네온사인", slot: "art", level: 0, price: 80, icon: "✨" },
  { key: "light_bulbs", name: "알전구", slot: "light", level: 7, price: 0, icon: "💡" },
  { key: "light_moon", name: "달과 별 모빌", slot: "light", level: 13, price: 0, icon: "🌙" },
  { key: "light_led", name: "무지개 LED", slot: "light", level: 0, price: 100, icon: "🌈" },
  { key: "wall_basic", name: "밝은 벽지", slot: "wall", level: 0, price: 0, icon: "🌤️" },
  { key: "wall_sky", name: "구름 벽지", slot: "wall", level: 5, price: 0, icon: "☁️" },
  { key: "wall_dots", name: "물방울 벽지", slot: "wall", level: 8, price: 0, icon: "🫧" },
  { key: "wall_nature", name: "숲빛 벽지", slot: "wall", level: 10, price: 0, icon: "🌿" },
  { key: "wall_space", name: "우주 벽지", slot: "wall", level: 0, price: 100, icon: "🚀" },
  { key: "wall_brick", name: "벽돌 벽지", slot: "wall", level: 15, price: 0, icon: "🧱" },
] as const satisfies readonly { key: string; name: string; slot: RoomSlot; level: number; price: number; icon: string }[];
export type RoomItem = (typeof ROOM_ITEMS)[number];
export type RoomItemKey = RoomItem["key"];

export function roomItem(key: string): RoomItem | undefined {
  return ROOM_ITEMS.find((i) => i.key === key);
}

/** 지금 방 모습. 고르지 않은 자리는 기본 소품(기본이 없으면 비움), 알 수 없는 값은 무시 */
export function roomLook(saved: { slot: string; itemKey: string }[]): Partial<Record<RoomSlot, RoomItemKey>> {
  const look: Partial<Record<RoomSlot, RoomItemKey>> = {};
  for (const item of ROOM_ITEMS) if (isBasicRoomItem(item)) look[item.slot] = item.key;
  for (const row of saved) {
    const item = roomItem(row.itemKey);
    if (item && item.slot === row.slot) look[item.slot] = item.key;
  }
  return look;
}

export const isBasicRoomItem = (item: { level: number; price: number }): boolean => item.level === 0 && item.price === 0;

/** 지금 놓을 수 있는 소품인지 */
export function roomItemOpen(item: RoomItem, level: number, owned: ReadonlySet<string>): boolean {
  return item.price > 0 ? owned.has(item.key) : level >= item.level;
}

export function checkEquip(key: string, level: number, owned: ReadonlySet<string>): Check {
  const item = roomItem(key);
  if (!item) return { ok: false, message: "소품을 다시 골라 주세요." };
  if (roomItemOpen(item, level, owned)) return { ok: true };
  return { ok: false, message: item.price > 0 ? "먼저 꿈으로 사야 놓을 수 있어요." : `레벨 ${item.level}부터 놓을 수 있어요.` };
}

export function checkRoomBuy(key: string, cash: number, owned: ReadonlySet<string>): Check {
  const item = roomItem(key);
  if (!item || item.price <= 0) return { ok: false, message: "소품을 다시 골라 주세요." };
  if (owned.has(item.key)) return { ok: false, message: "이미 산 소품이에요." };
  if (cash < item.price) return { ok: false, message: `꿈이 ${(item.price - cash).toLocaleString("ko-KR")} 모자라요.` };
  return { ok: true };
}

/** 다음 레벨에 열릴 소품들. 같은 레벨에 함께 열리는 것을 모두 돌려준다 */
export function nextRoomItems(level: number): RoomItem[] {
  const next = Math.min(...ROOM_ITEMS.filter((i) => i.level > level).map((i) => i.level));
  return ROOM_ITEMS.filter((i) => i.level === next);
}

/** 이 레벨 사이(from 초과, to 이하)에 새로 열린 소품 */
export const roomItemsBetween = (from: number, to: number): RoomItem[] => ROOM_ITEMS.filter((i) => i.level > from && i.level <= to);

// ── 캐릭터 ────────────────────────────────────────────

export const AVATAR_HAIR = {
  short: "단정한 머리", wave: "웨이브", bob: "단발", spiky: "활동적인 머리",
  long: "긴 생머리", ponytail: "포니테일", bun: "똥머리", buzz: "스포츠머리",
  shaggy: "장발", parted: "가르마", curly: "곱슬머리", twin: "양갈래",
} as const;
/** 배경 장면. stage 성장단계가 되면 고를 수 있다(단계마다 두 개씩) */
export const AVATAR_BACKGROUND = {
  sky: { label: "맑은 하늘", stage: 1 }, mint: { label: "민트 언덕", stage: 1 },
  forest: { label: "초록 숲", stage: 2 }, rose: { label: "벚꽃길", stage: 2 },
  ocean: { label: "깊은 바다", stage: 3 }, maker: { label: "메이커실", stage: 3 },
  sunset: { label: "노을 바다", stage: 4 }, violet: { label: "보랏빛 산", stage: 4 },
  night: { label: "별이 빛나는 밤", stage: 5 }, island: { label: "보물섬", stage: 5 },
  ship: { label: "선장의 갑판", stage: 6 }, aurora: { label: "오로라", stage: 6 },
} as const;
export type AvatarHair = keyof typeof AVATAR_HAIR;
export type AvatarBackground = keyof typeof AVATAR_BACKGROUND;
export const isHair = (v: string): v is AvatarHair => Object.hasOwn(AVATAR_HAIR, v);
export const isBackground = (v: string): v is AvatarBackground => Object.hasOwn(AVATAR_BACKGROUND, v);

/** 머리 모양 말고도 고를 수 있는 것들. 첫 값이 기본값이다. */
export const AVATAR_PARTS = {
  ge: { label: "성별", options: { boy: { label: "남자" }, girl: { label: "여자" } } },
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
  ac: { label: "소품", options: {
    // 안경은 실제로 쓰는 친구가 있어서 처음부터 고를 수 있다
    none: { label: "없음", stage: 1 }, glasses: { label: "동그란 안경", stage: 1 },
    pin: { label: "별 머리핀", stage: 2 }, bandage: { label: "반창고", stage: 2 },
    scarf: { label: "목도리", stage: 3 }, flower: { label: "꽃 장식", stage: 3 },
    headphones: { label: "헤드폰", stage: 4 }, goggles: { label: "탐험 고글", stage: 4 },
    spyglass: { label: "망원경", stage: 5 }, parrot: { label: "앵무새 친구", stage: 6 },
  } },
} as const;
/** 성별마다 고를 수 있는 머리 모양. 첫 값은 성별을 바꿨을 때 처음 보이는 모양이다 */
export const HAIR_BY_GENDER: Record<string, readonly { key: AvatarHair; label: string }[]> = {
  boy: (["short", "parted", "buzz", "spiky", "curly", "shaggy"] as const).map((key) => ({ key, label: AVATAR_HAIR[key] })),
  girl: (["long", "wave", "bob", "ponytail", "twin", "bun", "short"] as const).map((key) => ({ key, label: key === "short" ? "숏컷" : AVATAR_HAIR[key] })),
};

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

/** 성별을 바꾼다. 지금 머리 모양이 그 성별에 없으면 첫 모양으로 바꾼다 */
export function withGender(look: AvatarLook, ge: string): AvatarLook {
  const list = HAIR_BY_GENDER[ge] ?? HAIR_BY_GENDER.boy;
  return { ...look, ge, hair: list.some((h) => h.key === look.hair) ? look.hair : list[0].key };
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

/** 이 소품·배경을 고를 수 있는 성장단계 */
export const accessoryStage = (key: string): number => (AVATAR_PARTS.ac.options as Record<string, { stage: number }>)[key]?.stage ?? 1;
export const backgroundStage = (key: string): number => (isBackground(key) ? AVATAR_BACKGROUND[key].stage : 1);

/** 아직 열리지 않은 소품·배경을 새로 고르면 막는다. 이미 저장해 쓰던 것은 그대로 둘 수 있다 */
export function checkLookStage(next: { hair: string; background: string }, saved: { hair: string; background: string }, stage: number): { ok: true } | { ok: false; message: string } {
  const ac = parseLook(next.hair).ac;
  if (ac !== parseLook(saved.hair).ac && accessoryStage(ac) > stage) return { ok: false, message: `이 소품은 레벨 ${levelForStage(accessoryStage(ac))}이 되면 쓸 수 있어요.` };
  if (next.background !== saved.background && backgroundStage(next.background) > stage) return { ok: false, message: `이 배경은 레벨 ${levelForStage(backgroundStage(next.background))}이 되면 쓸 수 있어요.` };
  return { ok: true };
}

export function partColor(part: "hc" | "sk" | "ou", key: string): string {
  const options = AVATAR_PARTS[part].options as Record<string, { color: string }>;
  return (options[key] ?? options[partDefault(part)]).color;
}

// ── 공동체기금 ────────────────────────────────────────

export const DONATION = { amounts: [100, 300, 500], minTarget: 1000, maxTarget: 100000, targetUnit: 100, maxMinDonations: 10, defaultMinDonations: 2, suggestedPerStudent: 500 } as const;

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

/** 선생님이 기금에 넣거나 뺄 금액. 100꿈 단위, 넣은 돈은 모두 합쳐 목표 최대 금액까지 */
export function checkTeacherFund(amount: number, given: number, take: boolean): Check {
  if (!Number.isInteger(amount) || amount < DONATION.targetUnit || amount % DONATION.targetUnit) return { ok: false, message: `금액은 ${DONATION.targetUnit}꿈 단위로 적어 주세요.` };
  if (take && amount > given) return { ok: false, message: `선생님이 넣은 ${given.toLocaleString("ko-KR")}꿈까지만 뺄 수 있어요.` };
  if (!take && given + amount > DONATION.maxTarget) return { ok: false, message: `선생님은 모두 합쳐 ${DONATION.maxTarget.toLocaleString("ko-KR")}꿈까지 넣을 수 있어요.` };
  return { ok: true };
}

/** 목표 금액을 채우고, 사용 중인 모든 학생이 정한 횟수만큼 참여하면 달성 */
export function goalReached(input: { target: number; total: number; minDonations: number; countsPerActiveStudent: number[] }): boolean {
  return input.total >= input.target && input.countsPerActiveStudent.length > 0 && input.countsPerActiveStudent.every((n) => n >= input.minDonations);
}
