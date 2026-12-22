// 꿈 상점: 상품 확인, 사기(꿈·수량·한 주 개수), 지갑이 열려야 열림, 건네기·환불, 다른 반 막기
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { openPglite } from "../lib/server/db/client.ts";
import { shopItems, transactions } from "../lib/server/db/schema.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { afterBuyHint, checkBuy, checkItem, iconText, isSnack, SHOP_PRESETS, SHOP_TICKETS } from "../lib/odyssey/shop.ts";
import { bulkCreateStudents, createClassWithTeacher, setFeature } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding, getStudent } from "../lib/server/services/student.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { buyItem, markGiven, refundOrder, saveItem, setItemActive, shopBoard, shopHasItems, shopView } from "../lib/server/services/shop.ts";

const START = "2027-03-08";
const day = (n: number) => addDays(START, n - 1);

async function setup(n: number) {
  const db = await openPglite();
  const { classId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, Array.from({ length: n }, (_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((s) => s.studentId);
  for (const id of ids) { assert.ok((await chooseJob(db, id, "reporter")).ok || (await chooseJob(db, id, "designer")).ok); await finishOnboarding(db, id); }
  return { db, classId, ids };
}
const give = (db: Awaited<ReturnType<typeof openPglite>>, studentId: string, cashDelta: number) => db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId, kind: "adjustment", cashDelta }));
const item = { name: "초코바", icon: "🍫", description: "든든한 꿈 충전", price: 300, stock: 2, weeklyLimit: 1 };

test("상품 확인과 살 수 있는지 판단", () => {
  assert.equal(checkItem({ ...item, name: "  " }).ok, false);
  assert.equal(checkItem({ ...item, price: 10 }).ok, false, "너무 싼 값");
  assert.equal(checkItem({ ...item, stock: -1 }).ok, false);
  const fixed = checkItem({ ...item, icon: "<script>" });
  assert.ok(fixed.ok && fixed.item.icon === "art:choco", "정해진 그림만");
  assert.equal(checkItem({ ...item, icon: "art:jelly" }).ok, true, "직접 그린 그림도 고를 수 있음");
  assert.equal(iconText("art:jelly"), "🐻");
  assert.equal(iconText("🍩"), "🍩");
  for (const p of [...SHOP_PRESETS, ...SHOP_TICKETS]) {
    const r = checkItem(p);
    assert.ok(r.ok && r.item.icon === p.icon, `빠른 선택 ${p.name}은 그림까지 그대로 진열할 수 있음`);
  }
  assert.match((checkBuy({ ...item, active: true }, 100, 0, 0) as { message: string }).message, /200 모자라요/);
  assert.equal(checkBuy({ ...item, active: true, stock: 0 }, 1000, 0, 0).ok, false);
  assert.equal(checkBuy({ ...item, active: true }, 1000, 1, 0).ok, false, "한 주 1개");
  assert.equal(checkBuy({ ...item, active: true, weeklyLimit: 0 }, 1000, 5, 0).ok, true, "0이면 제한 없음");
  assert.equal(checkBuy({ ...item, active: true }, 1000, 0, 1).ok, false, "다른 간식을 이미 샀으면 안 됨");
  assert.equal(checkBuy({ ...item, icon: "🍱", active: true }, 1000, 0, 1).ok, true, "이용권은 간식으로 세지 않음");
  assert.ok(SHOP_PRESETS.every((p) => isSnack(p.icon)) && SHOP_TICKETS.every((p) => !isSnack(p.icon)));
  assert.match(afterBuyHint(1000, 300, [{ label: "자리값", amount: 1500 }]), /700꿈이 남아요. 자리값까지 800꿈/);
});

test("사기: 꿈이 빠지고 수량이 줄며, 한 주 개수와 품절을 지킴", async () => {
  const { db, classId, ids: [a, b, c] } = await setup(3);
  assert.ok((await saveItem(db, classId, null, item)).ok);
  const [row] = await db.select().from(shopItems).where(eq(shopItems.classId, classId));
  assert.equal((await buyItem(db, a, row.id, day(3))).ok, false, "지갑이 열리기 전에는 못 삼");
  for (const id of [a, b, c]) { await setFeature(db, classId, id, "wallet", true); await give(db, id, 1000); }
  const bought = await buyItem(db, a, row.id, day(3));
  assert.ok(bought.ok);
  assert.equal((await getStudent(db, a))!.cash, 700);
  assert.equal((await buyItem(db, a, row.id, day(4))).ok, false, "같은 주에 두 번째는 안 됨");
  assert.ok((await buyItem(db, b, row.id, day(4))).ok);
  assert.equal((await buyItem(db, c, row.id, day(4))).ok, false, "품절");
  const view = await shopView(db, a, classId, day(4));
  assert.equal(view.items[0].stock, 0);
  assert.equal(view.items[0].boughtThisWeek, 1);
  assert.equal(view.waiting.length, 1, "학생 화면에는 내 구매만");
  const ledger = await db.select().from(transactions).where(eq(transactions.studentId, a));
  assert.deepEqual(ledger.filter((t) => t.kind === "shop").map((t) => t.cashDelta), [-300]);
  // 다음 주에는 다시 살 수 있음(채워 넣은 뒤)
  assert.ok((await saveItem(db, classId, row.id, { ...item, stock: 5 })).ok);
  assert.ok((await buyItem(db, a, row.id, day(10))).ok);
});

test("간식은 종류와 상관없이 한 주에 한 번, 이용권은 따로, 환불하면 다시", async () => {
  const { db, classId, ids: [a] } = await setup(1);
  for (const [name, icon, price] of [["초콜릿", "art:choco", 100], ["젤리", "art:jelly", 200], ["노래", "🎵", 300]] as const) assert.ok((await saveItem(db, classId, null, { ...item, name, icon, price, stock: 9, weeklyLimit: 0 })).ok);
  await setFeature(db, classId, a, "wallet", true);
  await give(db, a, 3000);
  const [choco, jelly, song] = (await shopBoard(db, classId)).items;
  const both = await Promise.all([buyItem(db, a, choco.id, day(3)), buyItem(db, a, jelly.id, day(3))]);
  assert.equal(both.filter((x) => x.ok).length, 1, "동시에 눌러도 하나만");
  assert.ok((await buyItem(db, a, song.id, day(3))).ok, "이용권은 살 수 있음");
  assert.equal((await shopView(db, a, classId, day(3))).snacksThisWeek, 1);
  assert.equal((await buyItem(db, a, jelly.id, day(5))).ok, false);
  const snack = (await shopBoard(db, classId)).waiting.find((o) => o.itemIcon !== "🎵")!;
  assert.ok((await refundOrder(db, classId, snack.id)).ok);
  assert.ok((await buyItem(db, a, jelly.id, day(5))).ok, "환불받으면 다시 고를 수 있음");
  assert.ok((await buyItem(db, a, choco.id, day(10))).ok, "다음 주에는 다시");
});

test("선생님: 건네기, 환불(꿈과 수량 되돌림), 판매 중지, 다른 반 막기", async () => {
  const { db, classId, ids: [a] } = await setup(1);
  assert.equal(await shopHasItems(db, classId), false, "간식을 올리기 전에는 상점이 없음");
  assert.ok((await saveItem(db, classId, null, { ...item, name: "별사탕", icon: "🍬", price: 200 })).ok);
  assert.ok((await saveItem(db, classId, null, { ...item, name: "급식 1등", icon: "🍱", price: 250 })).ok);
  assert.equal(await shopHasItems(db, classId), true);
  await setFeature(db, classId, a, "wallet", true);
  await give(db, a, 1000);
  const first = (await shopBoard(db, classId)).items[0];
  assert.ok((await buyItem(db, a, first.id, day(3))).ok);
  assert.ok((await buyItem(db, a, (await shopBoard(db, classId)).items[1].id, day(3))).ok);
  let board = await shopBoard(db, classId);
  assert.equal(board.waiting.length, 2);
  assert.equal(board.waiting[0].studentName, "학생1");
  const [o1, o2] = board.waiting;
  assert.equal(await markGiven(db, "00000000-0000-0000-0000-000000000000", [o1.id]), 0, "다른 반은 못 건넴");
  assert.equal(await markGiven(db, classId, [o1.id]), 1);
  assert.equal((await refundOrder(db, classId, o1.id)).ok, false, "건넨 뒤에는 환불 안 됨");
  const cashBefore = (await getStudent(db, a))!.cash;
  assert.ok((await refundOrder(db, classId, o2.id)).ok);
  assert.equal((await getStudent(db, a))!.cash, cashBefore + o2.price);
  assert.equal((await refundOrder(db, classId, o2.id)).ok, false, "두 번 환불 안 됨");
  board = await shopBoard(db, classId);
  assert.equal(board.waiting.length, 0);
  assert.equal(board.items.find((i) => i.name === o2.itemName)?.sold, 0, "환불은 판매 수에서 뺌");
  assert.ok((await setItemActive(db, classId, first.id, false)).ok);
  assert.equal((await shopView(db, a, classId, day(3))).items.some((i) => i.id === first.id), false, "판매 중지한 상품은 학생에게 안 보임");
  assert.equal((await buyItem(db, a, first.id, day(3))).ok, false);
  assert.ok((await setItemActive(db, classId, (await shopBoard(db, classId)).items.find((i) => i.active)!.id, false)).ok);
  assert.equal(await shopHasItems(db, classId), false, "모두 판매를 멈추면 메뉴에서 숨음");
});
