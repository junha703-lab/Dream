// 기능 해금 규칙. 활동 조건을 채우거나, 핵심 기능은 "늦어도 이 날까지(바닥일)"가 되면 열린다.
import { ECONOMY, FEATURES, FEATURE_INFO, GROWTH_STAGES, type FeatureKey, LAST_WEEK_DAY } from "./config.ts";

export type ProgressSnapshot = {
  /** 확인받은 기본직업 업무 수 */
  basicTasksConfirmed: number;
  /** 확인받은 공고 업무 수 */
  postingsCompleted: number;
  /** 서로 다른 업무(기본업무 종류 + 공고) 경험 수 */
  distinctActivities: number;
  firstSalaryReceived: boolean;
  firstSavingDone: boolean;
  savings: number;
  /** 한 번이라도 저축 목표를 넘었는지 (나중에 출금해도 마이룸은 유지) */
  savingGoalReached: boolean;
  badgesEarned: number;
  donations: number;
  /** 항해 몇째 날인지(1~40, 시작 전 0) */
  day: number;
};

export type Requirement = { label: string; current: number; target: number };

type Rule = {
  feature: FeatureKey;
  met: (p: ProgressSnapshot) => boolean;
  /**
   * 활동을 마쳐도 이 날 전에는 열지 않는다. 처음 온 학생이 한꺼번에 많은 메뉴를 만나지 않도록
   * 한 번에 하나씩, 며칠 간격으로 새 기능을 만나게 한다.
   */
  openDay: number;
  /** 이 날이 되면 활동과 관계없이 모두 열림(핵심 기능만) */
  floorDay: number | null;
  requirement: (p: ProgressSnapshot) => Requirement;
  activityReason: string;
};

const clampCount = (n: number) => Math.max(0, n);

/**
 * 해금 사다리(D1 = 1주차 월요일, 주말 포함 7주)
 *  1주차  지갑(첫 업무 확인, D1~) → 은행(기본업무 2번, D3~)
 *  2주차  집·자리(첫 저축, D8~) → 일자리 공고(기본업무 4번, D10~) → 배지(첫 배지, D12~)
 *  3주차  나의 역량(서로 다른 업무 4가지, D15~) → 마이룸(저축 목표, D17~) → 공동체기금(공고 1번+저축, D19~)
 *  마지막 주(7주차)  항해 일지(D43)
 */
export const UNLOCK_RULES: readonly Rule[] = [
  { feature: "wallet", met: (p) => p.firstSalaryReceived, openDay: 1, floorDay: 3, activityReason: "첫 업무 확인",
    requirement: (p) => ({ label: "기본업무 확인받기", current: Math.min(1, clampCount(p.basicTasksConfirmed)), target: 1 }) },
  { feature: "bank", met: (p) => p.firstSalaryReceived && p.basicTasksConfirmed >= 2, openDay: 3, floorDay: 5, activityReason: "기본업무 2번",
    requirement: (p) => ({ label: "기본업무 확인받기", current: Math.min(2, clampCount(p.basicTasksConfirmed)), target: 2 }) },
  { feature: "housing", met: (p) => p.firstSavingDone, openDay: 8, floorDay: 10, activityReason: "첫 저축",
    requirement: (p) => ({ label: "은행에 처음 저축하기", current: p.firstSavingDone ? 1 : 0, target: 1 }) },
  { feature: "job_board", met: (p) => p.basicTasksConfirmed >= 4, openDay: 10, floorDay: 12, activityReason: "기본업무 4번",
    requirement: (p) => ({ label: "기본업무 확인받기", current: Math.min(4, clampCount(p.basicTasksConfirmed)), target: 4 }) },
  { feature: "badges", met: (p) => p.badgesEarned >= 1, openDay: 12, floorDay: null, activityReason: "첫 배지",
    requirement: (p) => ({ label: "새로운 경험으로 배지 받기", current: Math.min(1, clampCount(p.badgesEarned)), target: 1 }) },
  { feature: "competencies", met: (p) => p.distinctActivities >= 4, openDay: 15, floorDay: 19, activityReason: "서로 다른 업무 4가지",
    requirement: (p) => ({ label: "서로 다른 업무 경험하기", current: Math.min(4, clampCount(p.distinctActivities)), target: 4 }) },
  { feature: "my_room", met: (p) => p.savingGoalReached || p.savings >= ECONOMY.myRoomSavingGoal, openDay: 17, floorDay: null, activityReason: "저축 목표 달성",
    requirement: (p) => ({ label: "저축 목표(꿈)", current: Math.min(ECONOMY.myRoomSavingGoal, clampCount(p.savings)), target: ECONOMY.myRoomSavingGoal }) },
  { feature: "community_fund", met: (p) => p.postingsCompleted >= 1 && p.firstSavingDone, openDay: 19, floorDay: 24, activityReason: "공고 업무와 저축 경험",
    requirement: (p) => ({ label: "공고 업무 1번 + 저축 1번", current: (p.postingsCompleted >= 1 ? 1 : 0) + (p.firstSavingDone ? 1 : 0), target: 2 }) },
  { feature: "voyage_log", met: () => false, openDay: LAST_WEEK_DAY, floorDay: LAST_WEEK_DAY, activityReason: "마지막 주",
    requirement: (p) => ({ label: `마지막 주(D${LAST_WEEK_DAY})까지`, current: Math.min(LAST_WEEK_DAY, Math.max(0, p.day)), target: LAST_WEEK_DAY }) },
];

const RULE_BY_FEATURE = new Map(UNLOCK_RULES.map((rule) => [rule.feature, rule]));

export type UnlockDecision = { feature: FeatureKey; reason: string; byFloor: boolean };

/** 아직 열리지 않은 기능 중 지금 열려야 하는 것들 */
export function dueUnlocks(progress: ProgressSnapshot, unlocked: ReadonlySet<string>): UnlockDecision[] {
  const out: UnlockDecision[] = [];
  for (const rule of UNLOCK_RULES) {
    if (unlocked.has(rule.feature)) continue;
    if (rule.met(progress) && progress.day >= rule.openDay) out.push({ feature: rule.feature, reason: rule.activityReason, byFloor: false });
    else if (rule.floorDay !== null && progress.day >= rule.floorDay) out.push({ feature: rule.feature, reason: `D${rule.floorDay} 함께 열린 항로`, byFloor: true });
  }
  return out;
}

export type LockInfo = Requirement & { floorDay: number | null; openDay: number; waitingForDay: boolean };

export function requirementFor(feature: FeatureKey, progress: ProgressSnapshot): LockInfo {
  const rule = RULE_BY_FEATURE.get(feature)!;
  // 할 일은 다 했지만 아직 열리는 날이 안 된 경우
  const waitingForDay = rule.met(progress) && progress.day < rule.openDay;
  return { ...rule.requirement(progress), floorDay: rule.floorDay, openDay: rule.openDay, waitingForDay };
}

export type MenuEntry =
  | { feature: FeatureKey; state: "open" }
  | { feature: FeatureKey; state: "next"; requirement: LockInfo };

/**
 * 메뉴: 열린 기능 + 다음에 열릴 기능(진행도 포함). 나머지 잠긴 기능은 숨긴다.
 * 첫 주에는 다음 목표를 1개만, 그 뒤로는 2개까지 보여 준다. 사다리 순서가 빠른 것부터.
 */
export function menuFor(unlocked: ReadonlySet<string>, progress: ProgressSnapshot, maxNext = progress.day < 8 ? 1 : 2): MenuEntry[] {
  const open: MenuEntry[] = FEATURES.filter((f) => unlocked.has(f)).map((feature) => ({ feature, state: "open" as const }));
  const candidates = FEATURES.filter((f) => !unlocked.has(f) && f !== "voyage_log").map((feature, order) => {
    const requirement = requirementFor(feature, progress);
    const ratio = requirement.target ? requirement.current / requirement.target : 0;
    return { feature, requirement, order, ratio };
  });
  // 조건을 채웠는데도 잠긴 기능은 선생님이 닫은 것이라 '다음 기능'으로 안내하지 않는다
  const waiting = candidates.filter((c) => c.ratio < 1 || c.requirement.waitingForDay);
  const rank = (f: FeatureKey) => UNLOCK_RULES.findIndex((r) => r.feature === f);
  waiting.sort((a, b) => rank(a.feature) - rank(b.feature));
  const next: MenuEntry[] = waiting.slice(0, maxNext).map(({ feature, requirement }) => ({ feature, state: "next" as const, requirement }));
  // 원래 순서대로 보여 준다
  return [...open, ...next].sort((a, b) => FEATURES.indexOf(a.feature) - FEATURES.indexOf(b.feature));
}

/** 배지를 이만큼 모으면 마이룸이 없어도 5단계 */
export const STAGE5_BADGES = 3;

/** 성장단계(1~6). 순위가 아니라 어디까지 경험했는지를 나타낸다. */
export function growthStage(unlocked: ReadonlySet<string>, donations: number, badgesEarned = 0): number {
  let stage = 1;
  if (unlocked.has("wallet")) stage = 2;
  if (unlocked.has("job_board")) stage = 3;
  if (unlocked.has("competencies")) stage = 4;
  // 첫 배지는 첫 저축만 해도 받으므로, 배지로 5단계가 되려면 여러 경험이 쌓여야 한다
  if (stage >= 4 && (unlocked.has("my_room") || badgesEarned >= STAGE5_BADGES)) stage = 5;
  if (stage >= 4 && unlocked.has("community_fund") && donations >= 1) stage = 6;
  return stage;
}

export function stageName(stage: number): string {
  return GROWTH_STAGES[Math.min(GROWTH_STAGES.length, Math.max(1, stage)) - 1];
}

export function featureLabel(feature: FeatureKey): string {
  return FEATURE_INFO[feature].label;
}
