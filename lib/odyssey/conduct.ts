// 생활 규칙 단계. 벌보다 회복이 먼저이고, 꿈 차감은 같은 주 세 번째부터 작게.
export const CONDUCT = {
  /** 과태료로 고를 수 있는 금액(꿈). 낸 돈은 공동체기금으로 간다 */
  fineOptions: [100, 200] as const,
  /** 한 주 동안 위험한 일이 없을 때 반 전체에 주는 보너스(꿈) */
  safeWeekBonus: 100,
  behaviors: ["복도에서 뛰기", "친구 놀리기", "위험한 장난", "수업 방해", "태블릿으로 딴짓", "기타"] as const,
};

export type ConductAction = "note" | "fine" | "seat";

export const CONDUCT_STEPS = [
  { step: 1, title: "알려 주기", when: "처음", what: "경찰관이나 선생님이 말로 알려 줘요. 기록하지 않아요." },
  { step: 2, title: "회복하기", when: "같은 주 두 번째", what: "사과하기, 안전 포스터 만들기처럼 행동과 이어진 일을 하고 생활 기록만 남겨요." },
  { step: 3, title: "대가 치르기", when: "같은 주 세 번째", what: "과태료(공동체기금으로) 또는 다음 주급날까지 선생님 옆자리예요." },
  { step: 4, title: "함께 상의하기", when: "그 뒤에도 계속", what: "학생·보호자와 상담해요. 앱 밖의 일이에요." },
] as const;

/** 이번 주 기록 수로 권하는 단계: 기록이 없으면 2(회복), 하나라도 있으면 3, 셋 이상이면 4 */
export function suggestedStep(recordsThisWeek: number): 2 | 3 | 4 {
  if (recordsThisWeek >= 3) return 4;
  return recordsThisWeek >= 1 ? 3 : 2;
}

export function isFineAmount(n: number): boolean {
  return (CONDUCT.fineOptions as readonly number[]).includes(n);
}

export function isBehavior(s: string): boolean {
  return (CONDUCT.behaviors as readonly string[]).includes(s);
}

/** 선생님 옆자리를 주급날 정산에서 되돌릴지: 정산 당일에 앉힌 경우는 다음 주급날까지 둔다 */
export function timeoutEndsAtSettle(startedOn: string, settleDay: string): boolean {
  return startedOn < settleDay;
}

/** Date를 한국 날짜(YYYY-MM-DD)로 */
export function kstDate(d: Date): string {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}
