// 꿈 상점 규칙. 간식은 "주는" 것이 아니라 번 꿈으로 "사는" 것이다.
// 당연한 일(출석·1인1역)에는 간식을 주지 않고, 공고처럼 더 한 일로 번 돈을 지금 쓸지 모을지 스스로 고르게 한다.

export const SHOP = {
  minPrice: 50,
  maxPrice: 3000,
  maxStock: 300,
  maxWeeklyLimit: 10,
  nameMax: 20,
  descriptionMax: 60,
  /** 선생님이 상품 그림으로 고를 수 있는 것 */
  icons: ["🍬", "🍭", "🍫", "🍪", "🍩", "🧁", "🍦", "🍡", "🥤", "🧃", "🍿", "🥨", "🍙", "🍓", "🎁", "✏️", "📒", "🎟️", "⭐", "🌙"],
  /** 처음 상점을 열 때 넣어 두는 예시(선생님이 고치거나 지운다) */
  samples: [
    { name: "별사탕 한 줌", icon: "🍬", description: "입 안에서 반짝이는 작은 별", price: 200, stock: 15, weeklyLimit: 1 },
    { name: "초코바", icon: "🍫", description: "든든한 꿈 충전", price: 300, stock: 10, weeklyLimit: 1 },
    { name: "젤리 한 봉지", icon: "🍭", description: "말랑말랑 달콤한 선물", price: 250, stock: 10, weeklyLimit: 1 },
  ],
} as const;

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

export type BuyState = { price: number; stock: number; weeklyLimit: number; active: boolean };

/** 지금 이 학생이 이 상품을 살 수 있는지 */
export function checkBuy(item: BuyState, cash: number, boughtThisWeek: number): Check {
  if (!item.active) return { ok: false, message: "지금은 팔지 않는 상품이에요." };
  if (item.stock <= 0) return { ok: false, message: "다 팔렸어요. 선생님이 다시 채우면 살 수 있어요." };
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
