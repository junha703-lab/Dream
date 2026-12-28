// 돈 원장. 금액 변화는 반드시 이 함수로, 트랜잭션 안에서만 한다.
import { eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { students, transactions } from "../db/schema.ts";
import { TESTER } from "../../odyssey/config.ts";

export type MoneyKind = "first_salary" | "salary" | "attendance" | "job_reward" | "extra_task" | "rent" | "seat_fee" | "saving" | "withdrawal" | "interest" | "donation" | "adjustment" | "conduct" | "fine" | "safety_bonus" | "shop" | "shop_refund" | "room_item";

export const MONEY_KIND_LABEL: Record<string, string> = {
  first_salary: "첫 월급", salary: "주급", attendance: "출석", job_reward: "공고 보수", extra_task: "한 가지 더 보너스", rent: "주거비(세금)", seat_fee: "자리 선점비", saving: "저축", withdrawal: "저축 찾기",
  interest: "저축 이자", donation: "공동체기금", adjustment: "선생님 조정", conduct: "생활 기록", fine: "생활 규칙 과태료", safety_bonus: "안전한 한 주 보너스", shop: "꿈 상점", shop_refund: "꿈 상점 환불", room_item: "마이룸 소품",
};

export class MoneyError extends Error {}

/**
 * 학생 잔액을 바꾸고 원장에 남긴다. idempotencyKey가 이미 있으면 아무것도 하지 않고 false.
 * 현금이나 저축이 0보다 작아지면 MoneyError.
 */
export async function applyMoney(tx: Db, input: { studentId: string; kind: MoneyKind; cashDelta?: number; savingsDelta?: number; memo?: string; idempotencyKey?: string }): Promise<boolean> {
  // 학생 줄을 먼저 잠근 뒤에 같은 기록이 있는지 본다(정산과 미리 내기가 겹쳐도 한 번만)
  const [s] = await tx.select({ cash: students.cash, savings: students.savings, tester: students.tester }).from(students).where(eq(students.id, input.studentId)).for("update");
  if (!s) throw new MoneyError("학생을 찾을 수 없어요.");
  if (input.idempotencyKey) {
    const [dup] = await tx.select({ id: transactions.id }).from(transactions).where(eq(transactions.idempotencyKey, input.idempotencyKey)).limit(1);
    if (dup) return false;
  }
  const cashAfter = s.cash + (input.cashDelta ?? 0);
  const savingsAfter = s.savings + (input.savingsDelta ?? 0);
  if (cashAfter < 0) throw new MoneyError("현금이 부족해요.");
  if (savingsAfter < 0) throw new MoneyError("저축한 돈이 부족해요.");
  await tx.update(students).set({ cash: cashAfter, savings: savingsAfter, updatedAt: new Date() }).where(eq(students.id, input.studentId));
  await tx.insert(transactions).values({
    studentId: input.studentId, kind: input.kind, cashDelta: input.cashDelta ?? 0, savingsDelta: input.savingsDelta ?? 0,
    cashAfter, savingsAfter, memo: input.memo ?? "", idempotencyKey: input.idempotencyKey ?? null,
  });
  if (s.tester) await refillTester(tx, input.studentId);
  return true;
}

/** 테스트 계정의 현금이 떨어지지 않게 다시 채운다. 채운 것도 원장에 남는다 */
export async function refillTester(tx: Db, studentId: string): Promise<void> {
  const [s] = await tx.select({ cash: students.cash, savings: students.savings }).from(students).where(eq(students.id, studentId)).for("update");
  if (!s || s.cash >= TESTER.low) return;
  await tx.update(students).set({ cash: TESTER.full, updatedAt: new Date() }).where(eq(students.id, studentId));
  await tx.insert(transactions).values({ studentId, kind: "adjustment", cashDelta: TESTER.full - s.cash, savingsDelta: 0, cashAfter: TESTER.full, savingsAfter: s.savings, memo: "테스트 계정 채우기", idempotencyKey: null });
}
