// 4단계 나의 세계: 마이룸·캐릭터와 공동체기금.
// 학생 함수는 로그인한 학생 ID만, 교사 함수는 교사의 학급 ID만 받는다. 학생 화면에는 친구별 기부 여부·금액을 싣지 않는다.
import { and, asc, count, desc, eq, inArray, like, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { communityGoals, donations, studentProgress, studentRoom, students, teacherFlags, transactions } from "../db/schema.ts";
import { checkDonation, checkEquip, checkGoal, checkRoomBuy, checkTeacherFund, goalReached, isBackground, isBasicRoomItem, checkLookStage, normalizeLook, ROOM_ITEMS, roomItem, roomItemOpen, roomLook, type GoalInput } from "../../odyssey/world.ts";
import type { FeatureKey } from "../../odyssey/config.ts";
import { classVoyage, openFeatures, syncUnlocks, unlockRows } from "./progress.ts";
import { applyMoney, MoneyError } from "./money.ts";
import { getStudent, type Result } from "./student.ts";

const opened = async (db: Db, studentId: string): Promise<Set<FeatureKey>> => openFeatures(await unlockRows(db, studentId));

// ── 마이룸 ────────────────────────────────────────────

/** 지금까지 저축이 가장 많았을 때의 금액(항해일지) */
export async function bestSavings(db: Db, studentId: string): Promise<number> {
  const [row] = await db.select({ best: sql<number>`coalesce(max(${transactions.savingsAfter}), 0)::int` }).from(transactions).where(eq(transactions.studentId, studentId));
  return row?.best ?? 0;
}

/** 소품을 산 기록은 따로 두지 않고 돈 원장의 키로 남긴다. 키가 하나뿐이라 같은 소품 값이 두 번 빠지지 않는다 */
const roomBuyKey = (studentId: string, itemKey: string) => `room:${studentId}:${itemKey}`;

/** 꿈으로 산 소품 */
export async function ownedRoomItems(db: Db, studentId: string): Promise<Set<string>> {
  const forSale = ROOM_ITEMS.filter((i) => i.price > 0);
  const rows = await db.select({ key: transactions.idempotencyKey }).from(transactions)
    .where(and(eq(transactions.studentId, studentId), inArray(transactions.idempotencyKey, forSale.map((i) => roomBuyKey(studentId, i.key)))));
  const keys = new Set(rows.map((x) => x.key));
  return new Set(forSale.filter((i) => keys.has(roomBuyKey(studentId, i.key))).map((i) => i.key));
}

export async function myRoom(db: Db, studentId: string, level: number) {
  const [saved, owned] = await Promise.all([
    db.select({ slot: studentRoom.slot, itemKey: studentRoom.itemKey }).from(studentRoom).where(eq(studentRoom.studentId, studentId)),
    ownedRoomItems(db, studentId),
  ]);
  const usable = saved.filter((row) => { const item = roomItem(row.itemKey); return item && roomItemOpen(item, level, owned); });
  return { look: roomLook(usable), owned };
}

/** 멋진 소품을 꿈으로 사서 바로 놓는다. 학생 줄을 잠그고 확인하므로 두 번 눌러도 한 번만 산다 */
export async function buyRoomItem(db: Db, studentId: string, itemKey: string): Promise<Result<{ name: string; price: number }>> {
  if (!(await opened(db, studentId)).has("my_room")) return { ok: false, message: "아직 마이룸이 열리지 않았어요." };
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const [me] = await tx.select({ cash: students.cash }).from(students).where(eq(students.id, studentId)).for("update");
    if (!me) return { ok: false, message: "다시 로그인해 주세요." } as const;
    const check = checkRoomBuy(itemKey, me.cash, await ownedRoomItems(tx, studentId));
    if (!check.ok) return check;
    const item = roomItem(itemKey)!;
    await applyMoney(tx, { studentId, kind: "room_item", cashDelta: -item.price, memo: `마이룸 · ${item.icon} ${item.name}`, idempotencyKey: roomBuyKey(studentId, item.key) });
    await place(tx, studentId, item);
    return { ok: true, name: item.name, price: item.price } as const;
  });
}

async function place(db: Db, studentId: string, item: { slot: string; key: string }) {
  await db.insert(studentRoom).values({ studentId, slot: item.slot, itemKey: item.key })
    .onConflictDoUpdate({ target: [studentRoom.studentId, studentRoom.slot], set: { itemKey: item.key, equippedAt: new Date() } });
}

/** 소품 놓기. 이미 놓은 소품이면 치운다(기본 소품으로 돌아감) */
export async function toggleRoomItem(db: Db, studentId: string, itemKey: string, level: number): Promise<Result> {
  if (!(await opened(db, studentId)).has("my_room")) return { ok: false, message: "아직 마이룸이 열리지 않았어요." };
  const check = checkEquip(itemKey, level, await ownedRoomItems(db, studentId));
  if (!check.ok) return check;
  const item = roomItem(itemKey)!;
  const removed = await db.delete(studentRoom).where(and(eq(studentRoom.studentId, studentId), eq(studentRoom.slot, item.slot), eq(studentRoom.itemKey, item.key))).returning({ slot: studentRoom.slot });
  if (removed.length) return { ok: true };
  if (isBasicRoomItem(item)) {
    await db.delete(studentRoom).where(and(eq(studentRoom.studentId, studentId), eq(studentRoom.slot, item.slot)));
    return { ok: true };
  }
  await place(db, studentId, item);
  return { ok: true };
}

/** 캐릭터 꾸미기. 첫날부터 누구나 할 수 있고, 소품·배경은 성장단계(stage)만큼만 고를 수 있다 */
export async function updateAvatar(db: Db, studentId: string, input: { hair: string; background: string }, stage: number): Promise<Result> {
  const look = normalizeLook(input.hair);
  if (!look || !isBackground(input.background)) return { ok: false, message: "모습을 다시 골라 주세요." };
  const [saved] = await db.select({ hair: students.avatarHair, background: students.avatarBackground }).from(students).where(eq(students.id, studentId));
  if (!saved) return { ok: false, message: "다시 로그인해 주세요." };
  const check = checkLookStage({ hair: look, background: input.background }, saved, stage);
  if (!check.ok) return check;
  await db.update(students).set({ avatarHair: look, avatarBackground: input.background, updatedAt: new Date() }).where(eq(students.id, studentId));
  return { ok: true };
}

// ── 공동체기금 ────────────────────────────────────────

/** 사용 중인 학생별 참여 횟수·금액 (교사용) */
export async function goalParticipation(db: Db, classId: string, goalId: string) {
  return db.select({
    id: students.id, name: students.displayName, number: students.studentNumber,
    times: sql<number>`count(${donations.id})::int`, amount: sql<number>`coalesce(sum(${donations.amount}), 0)::int`,
  }).from(students).leftJoin(donations, and(eq(donations.studentId, students.id), eq(donations.goalId, goalId)))
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"), eq(students.tester, false)))
    .groupBy(students.id, students.displayName, students.studentNumber).orderBy(asc(students.studentNumber));
}

async function goalTotal(db: Db, goalId: string): Promise<number> {
  const [row] = await db.select({ total: sql<number>`coalesce(sum(${donations.amount}), 0)::int` }).from(donations)
    .innerJoin(students, eq(students.id, donations.studentId)).where(and(eq(donations.goalId, goalId), eq(students.tester, false)));
  // 생활 규칙 과태료도 목표 금액에 더한다(참여 횟수에는 넣지 않는다)
  const [fines] = await db.select({ total: sql<number>`coalesce(sum(-${transactions.cashDelta}), 0)::int` }).from(transactions)
    .where(and(eq(transactions.kind, "fine"), like(transactions.idempotencyKey, `fine:${goalId}:%`)));
  // 선생님이 보탠 돈도 금액에만 더한다
  const [goal] = await db.select({ teacher: communityGoals.teacherAmount }).from(communityGoals).where(eq(communityGoals.id, goalId));
  return (row?.total ?? 0) + (fines?.total ?? 0) + (goal?.teacher ?? 0);
}

/** 진행 중인 목표. 없으면 가장 최근에 이룬 목표 */
export async function currentGoal(db: Db, classId: string) {
  const rows = await db.select().from(communityGoals).where(eq(communityGoals.classId, classId)).orderBy(desc(communityGoals.createdAt));
  const goal = rows.find((g) => g.status === "active") ?? rows[0];
  if (!goal) return null;
  const people = await goalParticipation(db, classId, goal.id);
  return { ...goal, total: await goalTotal(db, goal.id), joined: people.filter((p) => p.times >= goal.minDonations).length, members: people.length };
}

/** 학생 화면: 반 전체 합계와 내 기록만 */
export async function communityView(db: Db, studentId: string, classId: string) {
  const goal = await currentGoal(db, classId);
  const [mine] = goal ? await db.select({ times: count(), amount: sql<number>`coalesce(sum(${donations.amount}), 0)::int` }).from(donations)
    .where(and(eq(donations.goalId, goal.id), eq(donations.studentId, studentId))) : [];
  return { goal, myTimes: mine?.times ?? 0, myAmount: mine?.amount ?? 0 };
}

export async function pastGoals(db: Db, classId: string) {
  return db.select().from(communityGoals).where(and(eq(communityGoals.classId, classId), eq(communityGoals.status, "achieved"))).orderBy(desc(communityGoals.achievedAt));
}

async function markAchieved(db: Db, goal: { id: string; classId: string; title: string }): Promise<void> {
  const done = await db.update(communityGoals).set({ status: "achieved", achievedAt: new Date() })
    .where(and(eq(communityGoals.id, goal.id), eq(communityGoals.status, "active"))).returning({ id: communityGoals.id });
  if (!done.length) return;
  await db.insert(teacherFlags).values({ classId: goal.classId, kind: "goal_achieved", message: `공동체 목표 "${goal.title}"을(를) 이뤘어요! 함께할 활동을 준비해 주세요.`, sourceKey: `goal:${goal.id}` }).onConflictDoNothing();
}

/** 목표를 이뤘는지 다시 확인한다. 기부, 목표 수정, 계정 사용 중지 뒤에 부른다 */
export async function refreshGoal(db: Db, classId: string): Promise<boolean> {
  const [goal] = await db.select().from(communityGoals).where(and(eq(communityGoals.classId, classId), eq(communityGoals.status, "active")));
  if (!goal) return false;
  const people = await goalParticipation(db, classId, goal.id);
  if (!goalReached({ target: goal.targetAmount, total: await goalTotal(db, goal.id), minDonations: goal.minDonations, countsPerActiveStudent: people.map((p) => p.times) })) return false;
  await markAchieved(db, goal);
  return true;
}

export async function donate(db: Db, studentId: string, goalId: string, amount: number, today: string): Promise<Result<{ achieved: boolean }>> {
  if (!(await opened(db, studentId)).has("community_fund")) return { ok: false, message: "아직 공동체기금이 열리지 않았어요." };
  const student = await getStudent(db, studentId);
  if (!student) return { ok: false, message: "다시 로그인해 주세요." };
  const check = checkDonation(amount, student.cash);
  if (!check.ok) return check;
  let result: Result<{ achieved: boolean }>;
  try {
    result = await db.transaction(async (raw) => {
      const tx = raw as unknown as Db;
      // 여러 명이 동시에 보태도 달성 확인이 어긋나지 않도록 목표 줄을 잠근다
      const [goal] = await tx.select().from(communityGoals).where(and(eq(communityGoals.id, goalId), eq(communityGoals.classId, student.classId))).for("update");
      if (!goal || goal.status !== "active") return { ok: false, message: "지금은 모으고 있는 목표가 아니에요." } as const;
      await applyMoney(tx, { studentId, kind: "donation", cashDelta: -amount, memo: `공동체기금 · ${goal.title}` });
      await tx.insert(donations).values({ goalId, studentId, amount });
      await tx.update(studentProgress).set({ donationCount: sql`${studentProgress.donationCount} + 1`, totalDonation: sql`${studentProgress.totalDonation} + ${amount}`, updatedAt: new Date() }).where(eq(studentProgress.studentId, studentId));
      return { ok: true, achieved: await refreshGoal(tx, student.classId) } as const;
    });
  } catch (error) {
    if (error instanceof MoneyError) return { ok: false, message: error.message };
    throw error;
  }
  if (result.ok) await syncUnlocks(db, studentId, (await classVoyage(db, student.classId, today)).day);
  return result;
}

/** 교사: 기금에 돈을 넣는다. 잘못 넣은 돈은 목표를 이루기 전까지 뺄 수 있다(take) */
export async function teacherFund(db: Db, classId: string, goalId: string, amount: number, take: boolean): Promise<Result<{ achieved: boolean }>> {
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const [goal] = await tx.select().from(communityGoals).where(and(eq(communityGoals.id, goalId), eq(communityGoals.classId, classId))).for("update");
    if (!goal || goal.status !== "active") return { ok: false, message: "지금은 모으고 있는 목표가 아니에요." } as const;
    const check = checkTeacherFund(amount, goal.teacherAmount, take);
    if (!check.ok) return check;
    await tx.update(communityGoals).set({ teacherAmount: goal.teacherAmount + (take ? -amount : amount) }).where(eq(communityGoals.id, goal.id));
    return { ok: true, achieved: await refreshGoal(tx, classId) } as const;
  });
}

/** 교사: 진행 중인 목표가 있으면 고치고, 없으면 새로 만든다. 모은 돈은 그대로 이어진다 */
export async function saveGoal(db: Db, classId: string, input: GoalInput): Promise<Result<{ created: boolean; achieved: boolean }>> {
  const check = checkGoal(input);
  if (!check.ok) return check;
  const values = { title: input.title.trim(), description: input.description.trim(), targetAmount: input.target, minDonations: input.minDonations };
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const updated = await tx.update(communityGoals).set(values).where(and(eq(communityGoals.classId, classId), eq(communityGoals.status, "active"))).returning({ id: communityGoals.id });
    if (!updated.length) await tx.insert(communityGoals).values({ classId, ...values });
    return { ok: true, created: !updated.length, achieved: updated.length ? await refreshGoal(tx, classId) : false } as const;
  });
}

/** 교사: 전학·장기 결석처럼 조건을 다 채우기 어려울 때 직접 달성으로 마무리 */
export async function finishGoal(db: Db, classId: string, goalId: string): Promise<Result> {
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    const [goal] = await tx.select().from(communityGoals).where(and(eq(communityGoals.id, goalId), eq(communityGoals.classId, classId))).for("update");
    if (!goal || goal.status !== "active") return { ok: false, message: "진행 중인 목표가 아니에요." } as const;
    await markAchieved(tx, goal);
    return { ok: true } as const;
  });
}
