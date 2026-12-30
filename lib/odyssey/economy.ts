// 돈 계산 규칙. 실제 반영은 서버가 한 트랜잭션 안에서 한다.
import { ECONOMY } from "./config.ts";

export type SavingCheck = { ok: true } | { ok: false; message: string };

export function checkSaving(amount: number, cash: number): SavingCheck {
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, message: "저축할 금액을 골라 주세요." };
  if (amount % ECONOMY.savingUnit !== 0) return { ok: false, message: `${ECONOMY.savingUnit}꿈 단위로 저축할 수 있어요.` };
  if (amount > ECONOMY.maxSavingPerRequest) return { ok: false, message: `한 번에 ${ECONOMY.maxSavingPerRequest.toLocaleString()}꿈까지 저축할 수 있어요.` };
  if (amount > cash) return { ok: false, message: "가진 현금보다 많이 저축할 수 없어요." };
  return { ok: true };
}

export function checkWithdrawal(amount: number, savings: number): SavingCheck {
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, message: "찾을 금액을 골라 주세요." };
  if (amount % ECONOMY.savingUnit !== 0) return { ok: false, message: `${ECONOMY.savingUnit}꿈 단위로 찾을 수 있어요.` };
  if (amount > savings) return { ok: false, message: "저축한 돈보다 많이 찾을 수 없어요." };
  return { ok: true };
}

export function weeklyInterest(savings: number): number {
  return Math.floor(Math.max(0, savings) * ECONOMY.weeklyInterestRate);
}

export type SettlementInput = {
  week: number;
  cash: number;
  savings: number;
  /** 이번 주에 확인받은 기본업무 수 */
  tasksConfirmedThisWeek: number;
  /** 자리 주거비(없으면 0) */
  rent: number;
  salary?: number;
  /** 자리가 있는지. 주거비를 내는 주에 자리가 없으면 교사 확인 목록에 올린다 */
  hasSeat?: boolean;
};

export type SettlementResult = {
  salary: number;
  rent: number;
  /** 주거비 중 현금이 모자라 저축에서 낸 몫 */
  rentFromSavings: number;
  interest: number;
  cashAfter: number;
  savingsAfter: number;
  flags: ("no_task" | "rent_shortage" | "no_seat")[];
};

/**
 * 주급날 정산: 주급(2주차부터, 그 주 기본업무 확인 1회 이상) → 주거비(2주차부터) → 저축 이자. 1주차는 인턴 주간이라 주급도 이자도 없다.
 * 주거비는 현금에서 먼저 내고 모자란 만큼만 저축에서 낸다. 둘을 합쳐도 모자라면 받지 않고 교사 확인 목록에 올린다.
 */
export function settleWeek(input: SettlementInput): SettlementResult {
  const flags: SettlementResult["flags"] = [];
  const intern = input.week < ECONOMY.salaryStartsWeek;
  const salary = !intern && input.tasksConfirmedThisWeek > 0 ? (input.salary ?? ECONOMY.weeklySalary) : 0;
  if (!intern && !salary) flags.push("no_task");
  let cash = input.cash + salary;
  let savings = input.savings;
  let rent = 0;
  let rentFromSavings = 0;
  if (input.week >= ECONOMY.rentStartsWeek && input.hasSeat === false) flags.push("no_seat");
  if (input.week >= ECONOMY.rentStartsWeek && input.rent > 0) {
    if (cash + savings >= input.rent) { rent = input.rent; rentFromSavings = Math.max(0, rent - cash); cash -= rent - rentFromSavings; savings -= rentFromSavings; } else flags.push("rent_shortage");
  }
  const interest = intern ? 0 : weeklyInterest(savings);
  return { salary, rent, rentFromSavings, interest, cashAfter: cash, savingsAfter: savings + interest, flags };
}
