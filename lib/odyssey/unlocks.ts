// 기능 해금 규칙. 활동 조건을 채우거나, 핵심 기능은 "늦어도 이 날까지(바닥일)"가 되면 열린다.
import { ECONOMY, FEATURES, FEATURE_INFO, GROWTH_STAGES, type FeatureKey } from "./config.ts";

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
  /** 이 날이 되면 활동과 관계없이 모두 열림(핵심 기능만) */
  floorDay: number | null;
  requirement: (p: ProgressSnapshot) => Requirement;
  activityReason: string;
};

const clampCount = (n: number) => Math.max(0, n);

export const UNLOCK_RULES: readonly Rule[] = [
  { feature: "wallet", met: (p) => p.firstSalaryReceived, floorDay: 3, activityReason: "첫 월급",
    requirement: (p) => ({ label: "기본직업 업무 확인받기", current: Math.min(1, clampCount(p.basicTasksConfirmed)), target: 1 }) },
  { feature: "bank", met: (p) => p.firstSalaryReceived, floorDay: 3, activityReason: "첫 월급",
    requirement: (p) => ({ label: "첫 월급 받기", current: p.firstSalaryReceived ? 1 : 0, target: 1 }) },
  { feature: "housing", met: (p) => p.firstSavingDone, floorDay: 7, activityReason: "첫 저축",
    requirement: (p) => ({ label: "처음으로 저축하기", current: p.firstSavingDone ? 1 : 0, target: 1 }) },
  { feature: "job_board", met: (p) => p.basicTasksConfirmed >= 2, floorDay: 10, activityReason: "기본업무 2회",
    requirement: (p) => ({ label: "기본직업 업무 확인받기", current: Math.min(2, clampCount(p.basicTasksConfirmed)), target: 2 }) },
  { feature: "competencies", met: (p) => p.distinctActivities >= 4, floorDay: 17, activityReason: "서로 다른 업무 4회",
    requirement: (p) => ({ label: "서로 다른 업무 경험하기", current: Math.min(4, clampCount(p.distinctActivities)), target: 4 }) },
  { feature: "badges", met: (p) => p.badgesEarned >= 1, floorDay: null, activityReason: "첫 배지",
    requirement: (p) => ({ label: "새로운 경험으로 배지 받기", current: Math.min(1, clampCount(p.badgesEarned)), target: 1 }) },
  { feature: "my_room", met: (p) => p.savingGoalReached || p.savings >= ECONOMY.myRoomSavingGoal, floorDay: null, activityReason: "저축 목표 달성",
    requirement: (p) => ({ label: "저축 목표(꿈)", current: Math.min(ECONOMY.myRoomSavingGoal, clampCount(p.savings)), target: ECONOMY.myRoomSavingGoal }) },
  { feature: "community_fund", met: (p) => p.postingsCompleted >= 1 && p.firstSavingDone, floorDay: 22, activityReason: "공고 업무와 저축 경험",
    requirement: (p) => ({ label: "공고 업무 1번 + 저축 1번", current: (p.postingsCompleted >= 1 ? 1 : 0) + (p.firstSavingDone ? 1 : 0), target: 2 }) },
  { feature: "voyage_log", met: () => false, floorDay: 36, activityReason: "마지막 주",
    requirement: (p) => ({ label: "6주차(D36)까지", current: Math.min(36, Math.max(0, p.day)), target: 36 }) },
];

const RULE_BY_FEATURE = new Map(UNLOCK_RULES.map((rule) => [rule.feature, rule]));

export type UnlockDecision = { feature: FeatureKey; reason: string; byFloor: boolean };

/** 아직 열리지 않은 기능 중 지금 열려야 하는 것들 */
export function dueUnlocks(progress: ProgressSnapshot, unlocked: ReadonlySet<string>): UnlockDecision[] {
  const out: UnlockDecision[] = [];
  for (const rule of UNLOCK_RULES) {
    if (unlocked.has(rule.feature)) continue;
    if (rule.met(progress)) out.push({ feature: rule.feature, reason: rule.activityReason, byFloor: false });
    else if (rule.floorDay !== null && progress.day >= rule.floorDay) out.push({ feature: rule.feature, reason: `D${rule.floorDay} 함께 열린 항로`, byFloor: true });
  }
  return out;
}

export function requirementFor(feature: FeatureKey, progress: ProgressSnapshot): Requirement & { floorDay: number | null } {
  const rule = RULE_BY_FEATURE.get(feature)!;
  return { ...rule.requirement(progress), floorDay: rule.floorDay };
}

export type MenuEntry =
  | { feature: FeatureKey; state: "open" }
  | { feature: FeatureKey; state: "next"; requirement: Requirement & { floorDay: number | null } };

/**
 * 메뉴: 열린 기능 + 다음에 열릴 기능 최대 2개(진행도 포함). 나머지 잠긴 기능은 숨긴다.
 * 다음 후보는 진행이 많이 된 것, 바닥일이 가까운 것 순.
 */
export function menuFor(unlocked: ReadonlySet<string>, progress: ProgressSnapshot, maxNext = 2): MenuEntry[] {
  const open: MenuEntry[] = FEATURES.filter((f) => unlocked.has(f)).map((feature) => ({ feature, state: "open" as const }));
  const candidates = FEATURES.filter((f) => !unlocked.has(f) && f !== "voyage_log").map((feature, order) => {
    const requirement = requirementFor(feature, progress);
    const ratio = requirement.target ? requirement.current / requirement.target : 0;
    return { feature, requirement, order, ratio };
  });
  // 조건을 채웠는데도 잠긴 기능은 선생님이 닫은 것이라 '다음 기능'으로 안내하지 않는다
  const waiting = candidates.filter((c) => c.ratio < 1);
  waiting.sort((a, b) => b.ratio - a.ratio || a.order - b.order);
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
