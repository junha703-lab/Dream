// 꿈 상점 규칙. 간식은 "주는" 것이 아니라 번 꿈으로 "사는" 것이다.
// 당연한 일(출석·1인1역)에는 간식을 주지 않고, 공고처럼 더 한 일로 번 돈을 지금 쓸지 모을지 스스로 고르게 한다.

export const SHOP = {
  minPrice: 50,
  maxPrice: 3000,
  maxStock: 300,
  maxWeeklyLimit: 10,
  /** 간식은 종류와 상관없이 한 사람이 한 주에 살 수 있는 개수 */
  snacksPerWeek: 1,
  nameMax: 20,
  descriptionMax: 60,
  /** 선생님이 상품 그림으로 고를 수 있는 것. 앞의 네 개(art:…)는 직접 그린 그림 */
  icons: ["art:choco", "art:candy", "art:jelly", "art:snack", "🍬", "🍭", "🍫", "🍪", "🍩", "🧁", "🍦", "🍡", "🥤", "🧃", "🍿", "🥨", "🍙", "🍓", "🎁", "✏️", "📒", "🎟️", "⭐", "🌙", "🍱", "🎵"],
} as const;

/** 직접 그린 그림과, 글자로 적을 때(지갑 기록·확인 창) 대신 쓰는 이모지 */
export const SHOP_ART: Record<string, { label: string; emoji: string }> = {
  "art:choco": { label: "초콜릿", emoji: "🍫" },
  "art:candy": { label: "사탕", emoji: "🍬" },
  "art:jelly": { label: "젤리", emoji: "🐻" },
  "art:snack": { label: "특식 과자", emoji: "🍪" },
};

/**
 * 선생님이 누르면 입력 칸을 채워 주는 빠른 선택. 진열대에 바로 올라가지 않고, 선생님이 확인하고 "진열하기"를 눌러야 생긴다.
 * 가격은 권장값(주급 1,000 · 주거비 400이라 한 주에 쓸 수 있는 돈은 600꿈 정도)
 */
export const SHOP_PRESETS = [
  { key: "choco", name: "초콜릿", icon: "art:choco", description: "달콤하게 꿈 충전", price: 300, stock: 10, weeklyLimit: 1 },
  { key: "candy", name: "사탕", icon: "art:candy", description: "입 안에서 반짝이는 작은 별", price: 200, stock: 15, weeklyLimit: 1 },
  { key: "jelly", name: "젤리", icon: "art:jelly", description: "말랑말랑 달콤한 선물", price: 250, stock: 10, weeklyLimit: 1 },
  { key: "snack", name: "특식 과자", icon: "art:snack", description: "특별한 날의 바삭한 선물", price: 500, stock: 5, weeklyLimit: 1 },
] as const;

/** 돈이 들지 않는 이용권 빠른 선택. 하루 한 명씩 쓰도록 한 주 수량을 등교일 수 안으로 둔다. 쓰는 날 선생님이 교환권을 건넨 것으로 표시한다 */
export const SHOP_TICKETS = [
  { key: "lunch", name: "급식 1등 이용권", icon: "🍱", description: "하루 동안 급식 줄 맨 앞에 서요. 하루에 한 명만 써요", price: 300, stock: 5, weeklyLimit: 1 },
  { key: "song", name: "노래 고르기 이용권", icon: "🎵", description: "쉬는 시간에 함께 들을 노래 한 곡을 골라요", price: 200, stock: 5, weeklyLimit: 1 },
] as const;

/** 간식이 아닌 상품(이용권·학용품)의 그림. 나머지 그림은 모두 간식으로 세어 한 주에 한 번만 살 수 있다 */
export const NOT_SNACK_ICONS: readonly string[] = ["🎁", "✏️", "📒", "🎟️", "⭐", "🌙", "🍱", "🎵"];
export const isSnack = (icon: string): boolean => !NOT_SNACK_ICONS.includes(icon);

export const isArtIcon = (icon: string) => icon.startsWith("art:");
/** 글자 자리에 넣을 상품 그림(직접 그린 그림은 비슷한 이모지로) */
export const iconText = (icon: string) => SHOP_ART[icon]?.emoji ?? icon;

export type ShopItemInput = { name: string; icon: string; description: string; price: number; stock: number; weeklyLimit: number };
type Check<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const isInt = (n: number) => Number.isInteger(n);

/** 선생님이 올리는 상품을 확인하고 다듬는다 */
export function checkItem(input: ShopItemInput): Check<{ item: ShopItemInput }> {
  const name = input.name.trim().replace(/\s+/g, " ");
  const description = input.description.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, message: "상품 이름을 적어 주세요." };
  if (name.length > SHOP.nameMax) return { ok: false, message: `상품 이름은 ${SHOP.nameMax}자까지예요.` };
  if (description.length > SHOP.descriptionMax) return { ok: false, message: `설명은 ${SHOP.descriptionMax}자까지예요.` };
  if (!isInt(input.price) || input.price < SHOP.minPrice || input.price > SHOP.maxPrice) return { ok: false, message: `가격은 ${SHOP.minPrice}~${SHOP.maxPrice}꿈 사이로 정해 주세요.` };
  if (!isInt(input.stock) || input.stock < 0 || input.stock > SHOP.maxStock) return { ok: false, message: `수량은 0~${SHOP.maxStock}개로 정해 주세요.` };
  if (!isInt(input.weeklyLimit) || input.weeklyLimit < 0 || input.weeklyLimit > SHOP.maxWeeklyLimit) return { ok: false, message: `한 주에 살 수 있는 개수는 0~${SHOP.maxWeeklyLimit}개예요. 0은 제한 없음.` };
  const icon = (SHOP.icons as readonly string[]).includes(input.icon) ? input.icon : SHOP.icons[0];
  return { ok: true, item: { name, icon, description, price: input.price, stock: input.stock, weeklyLimit: input.weeklyLimit } };
}

export type BuyState = { icon: string; price: number; stock: number; weeklyLimit: number; active: boolean };

/** 지금 이 학생이 이 상품을 살 수 있는지 */
export function checkBuy(item: BuyState, cash: number, boughtThisWeek: number, snacksThisWeek: number): Check {
  if (!item.active) return { ok: false, message: "지금은 팔지 않는 상품이에요." };
  if (item.stock <= 0) return { ok: false, message: "다 팔렸어요. 선생님이 다시 채우면 살 수 있어요." };
  if (isSnack(item.icon) && snacksThisWeek >= SHOP.snacksPerWeek) return { ok: false, message: "간식은 한 주에 한 번만 살 수 있어요. 다음 주에 다시 와요." };
  if (item.weeklyLimit > 0 && boughtThisWeek >= item.weeklyLimit) return { ok: false, message: `이 상품은 한 주에 ${item.weeklyLimit}개까지 살 수 있어요. 다음 주에 다시 와요.` };
  if (cash < item.price) return { ok: false, message: `꿈이 ${(item.price - cash).toLocaleString("ko-KR")} 모자라요. 공고 업무로 더 모아 봐요.` };
  return { ok: true };
}

/** 사면 무엇을 미루게 되는지 한 줄로(경제 감각: 기회비용) */
export function afterBuyHint(cash: number, price: number, goals: { label: string; amount: number }[]): string {
  const left = cash - price;
  const next = goals.filter((g) => g.amount > left).sort((a, b) => a.amount - b.amount)[0];
  return next ? `사고 나면 ${left.toLocaleString("ko-KR")}꿈이 남아요. ${next.label}까지 ${(next.amount - left).toLocaleString("ko-KR")}꿈 더 모아야 해요.` : `사고 나면 ${left.toLocaleString("ko-KR")}꿈이 남아요.`;
}
