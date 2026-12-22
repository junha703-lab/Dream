// 꿈 상점. 학생 함수는 로그인한 학생 ID만, 교사 함수는 교사의 학급 ID만 받는다.
// 학생 화면에는 자기 구매만 싣는다. 누가 무엇을 샀는지는 선생님만 본다.
import { and, asc, count, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { shopItems, shopOrders, students } from "../db/schema.ts";
import { checkBuy, checkItem, iconText, isSnack, NOT_SNACK_ICONS, type ShopItemInput } from "../../odyssey/shop.ts";
import { classVoyage, openFeatures, unlockRows } from "./progress.ts";
import { applyMoney, MoneyError } from "./money.ts";
import { getStudent, type Result } from "./student.ts";

/** 상점은 지갑이 열리면 함께 열린다 */
export async function shopOpen(db: Db, studentId: string): Promise<boolean> {
  return openFeatures(await unlockRows(db, studentId)).has("wallet");
}

const counted = sql<number>`count(*)::int`;

/** 학생: 상품 목록과 내 구매 */
export async function shopView(db: Db, studentId: string, classId: string, today: string) {
  const [{ week }, items, mine] = await Promise.all([classVoyage(db, classId, today),
  db.select().from(shopItems).where(and(eq(shopItems.classId, classId), eq(shopItems.active, true))).orderBy(asc(shopItems.price), asc(shopItems.createdAt)),
  db.select().from(shopOrders).where(eq(shopOrders.studentId, studentId)).orderBy(desc(shopOrders.createdAt)).limit(30)]);
  const thisWeek = new Map<string, number>();
  for (const o of mine) if (o.week === week && o.status !== "refunded") thisWeek.set(o.itemId, (thisWeek.get(o.itemId) ?? 0) + 1);
  const snacksThisWeek = mine.filter((o) => o.week === week && o.status !== "refunded" && isSnack(o.itemIcon)).length;
  return {
    week, snacksThisWeek,
    items: items.map((i) => ({ id: i.id, name: i.name, icon: i.icon, description: i.description, price: i.price, stock: i.stock, weeklyLimit: i.weeklyLimit, boughtThisWeek: thisWeek.get(i.id) ?? 0 })),
    waiting: mine.filter((o) => o.status === "waiting"),
    history: mine.filter((o) => o.status !== "waiting").slice(0, 10),
  };
}

/** 학생: 사기. 수량과 한 주 개수는 상품 줄을 잠그고 확인한다(동시에 눌러도 넘치지 않게) */
export async function buyItem(db: Db, studentId: string, itemId: string, today: string): Promise<Result<{ name: string; icon: string; price: number }>> {
  if (!(await shopOpen(db, studentId))) return { ok: false, message: "아직 꿈 상점이 열리지 않았어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const { week } = await classVoyage(db, student.classId, today);
  try {
    return await db.transaction(async (raw) => {
      const tx = raw as unknown as Db;
      const [item] = await tx.select().from(shopItems).where(and(eq(shopItems.id, itemId), eq(shopItems.classId, student.classId))).for("update");
      if (!item) return { ok: false, message: "상품을 찾을 수 없어요." } as const;
      // 학생 줄을 먼저 잠가야 서로 다른 간식 두 개를 동시에 눌러도 한 개만 산다
      const [me] = await tx.select({ cash: students.cash }).from(students).where(eq(students.id, studentId)).for("update");
      const mineThisWeek = and(eq(shopOrders.studentId, studentId), eq(shopOrders.week, week), ne(shopOrders.status, "refunded"));
      const [bought] = await tx.select({ n: counted }).from(shopOrders).where(and(mineThisWeek, eq(shopOrders.itemId, itemId)));
      const [snacks] = await tx.select({ n: counted }).from(shopOrders).where(and(mineThisWeek, notInArray(shopOrders.itemIcon, [...NOT_SNACK_ICONS])));
      const check = student.tester ? checkBuy(item, me?.cash ?? 0, 0, 0) : checkBuy(item, me?.cash ?? 0, bought?.n ?? 0, snacks?.n ?? 0);
      if (!check.ok) return check;
      const [order] = await tx.insert(shopOrders).values({ classId: student.classId, itemId, studentId, itemName: item.name, itemIcon: item.icon, price: item.price, week }).returning({ id: shopOrders.id });
      await applyMoney(tx, { studentId, kind: "shop", cashDelta: -item.price, memo: `꿈 상점 · ${iconText(item.icon)} ${item.name}`, idempotencyKey: `shop:${week}:${order.id}` });
      // 테스트 계정은 아이들 몫의 수량을 줄이지 않는다
      if (!student.tester) await tx.update(shopItems).set({ stock: item.stock - 1, updatedAt: new Date() }).where(eq(shopItems.id, itemId));
      return { ok: true, name: item.name, icon: item.icon, price: item.price } as const;
    });
  } catch (error) {
    if (error instanceof MoneyError) return { ok: false, message: error.message };
    throw error;
  }
}

// ── 선생님 ────────────────────────────────────────────

export async function shopBoard(db: Db, classId: string) {
  const items = await db.select().from(shopItems).where(eq(shopItems.classId, classId)).orderBy(desc(shopItems.active), asc(shopItems.price), asc(shopItems.createdAt));
  const orderRows = await db
    .select({ id: shopOrders.id, itemName: shopOrders.itemName, itemIcon: shopOrders.itemIcon, price: shopOrders.price, week: shopOrders.week, status: shopOrders.status, createdAt: shopOrders.createdAt, handledAt: shopOrders.handledAt, studentName: students.displayName, studentNumber: students.studentNumber })
    .from(shopOrders).innerJoin(students, eq(students.id, shopOrders.studentId))
    .where(eq(shopOrders.classId, classId)).orderBy(desc(shopOrders.createdAt)).limit(80);
  const sold = await db.select({ itemId: shopOrders.itemId, n: count() }).from(shopOrders).where(and(eq(shopOrders.classId, classId), ne(shopOrders.status, "refunded"))).groupBy(shopOrders.itemId);
  const soldBy = new Map(sold.map((s) => [s.itemId, Number(s.n)]));
  return {
    items: items.map((i) => ({ ...i, sold: soldBy.get(i.id) ?? 0 })),
    waiting: orderRows.filter((o) => o.status === "waiting").reverse(),
    done: orderRows.filter((o) => o.status !== "waiting").slice(0, 20),
  };
}

export async function saveItem(db: Db, classId: string, itemId: string | null, input: ShopItemInput): Promise<Result> {
  const check = checkItem(input);
  if (!check.ok) return check;
  if (itemId) {
    const updated = await db.update(shopItems).set({ ...check.item, updatedAt: new Date() }).where(and(eq(shopItems.id, itemId), eq(shopItems.classId, classId))).returning({ id: shopItems.id });
    return updated.length ? { ok: true } : { ok: false, message: "상품을 찾을 수 없어요." };
  }
  await db.insert(shopItems).values({ classId, ...check.item });
  return { ok: true };
}

/** 학급에 팔고 있는 상품이 있는지. 선생님이 간식을 올려야 학생 메뉴에 꿈 상점이 생긴다 */
export async function shopHasItems(db: Db, classId: string): Promise<boolean> {
  const [row] = await db.select({ n: counted }).from(shopItems).where(and(eq(shopItems.classId, classId), eq(shopItems.active, true)));
  return (row?.n ?? 0) > 0;
}

export async function setItemActive(db: Db, classId: string, itemId: string, active: boolean): Promise<Result> {
  const updated = await db.update(shopItems).set({ active, updatedAt: new Date() }).where(and(eq(shopItems.id, itemId), eq(shopItems.classId, classId))).returning({ id: shopItems.id });
  return updated.length ? { ok: true } : { ok: false, message: "상품을 찾을 수 없어요." };
}

/** 간식을 건넸다고 표시. 여러 개를 한 번에 */
export async function markGiven(db: Db, classId: string, orderIds: string[]): Promise<number> {
  if (!orderIds.length) return 0;
  const rows = await db.update(shopOrders).set({ status: "given", handledAt: new Date() })
    .where(and(eq(shopOrders.classId, classId), eq(shopOrders.status, "waiting"), inArray(shopOrders.id, orderIds))).returning({ id: shopOrders.id });
  return rows.length;
}

/** 아직 건네지 않은 구매를 취소하고 꿈을 돌려준다. 수량도 되돌린다 */
export async function refundOrder(db: Db, classId: string, orderId: string): Promise<Result<{ name: string }>> {
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const [order] = await tx.select().from(shopOrders).where(and(eq(shopOrders.id, orderId), eq(shopOrders.classId, classId))).for("update");
    if (!order) return { ok: false, message: "구매 기록을 찾을 수 없어요." } as const;
    if (order.status !== "waiting") return { ok: false, message: "이미 건넸거나 돌려준 구매예요." } as const;
    await tx.update(shopOrders).set({ status: "refunded", handledAt: new Date() }).where(eq(shopOrders.id, orderId));
    await applyMoney(tx, { studentId: order.studentId, kind: "shop_refund", cashDelta: order.price, memo: `꿈 상점 환불 · ${iconText(order.itemIcon)} ${order.itemName}`, idempotencyKey: `shop-refund:${order.id}` });
    const [buyer] = await tx.select({ tester: students.tester }).from(students).where(eq(students.id, order.studentId));
    if (!buyer?.tester) await tx.update(shopItems).set({ stock: sql`${shopItems.stock} + 1`, updatedAt: new Date() }).where(eq(shopItems.id, order.itemId));
    return { ok: true, name: order.itemName } as const;
  });
}
