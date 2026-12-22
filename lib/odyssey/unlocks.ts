// 기능 해금 규칙. 활동 조건을 채우거나, 핵심 기능은 "늦어도 이 날까지(바닥일)"가 되면 열린다.
import { ECONOMY, FEATURES, FEATURE_INFO, type FeatureKey, LAST_WEEK_DAY } from "./config.ts";
import { dayLabel } from "./calendar.ts";
import { heroRank } from "./hero.ts";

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
  /** 지금까지 번 꿈(쓴 돈은 빼지 않음) */
  earned: number;
  /** 업무를 확인받은 서로 다른 날 수 */
  workDays: number;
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

/**
 * 해금 사다리. 조건을 채우면 날짜와 상관없이 그 자리에서 열린다. 괄호 안은 늦어도 모두에게 열리는 날.
 *  지갑: 첫 업무 확인(1주차 수) → 은행: 기본업무 2번(1주차 목) → 집·자리: 첫 저축(2주차 화) → 일자리 공고: 기본업무 3번(2주차 월)
 *  배지: 첫 배지 / 나의 역량: 서로 다른 업무 3가지(2주차 목) / 마이룸: 저축 목표 / 공동체기금: 공고 1번+저축 1번(3주차 월)
 *  항해 일지: 마지막 주 월요일
 */
export const UNLOCK_RULES: readonly Rule[] = [
  { feature: "wallet", met: (p) => p.firstSalaryReceived, floorDay: 3, activityReason: "첫 업무 확인",
    requirement: (p) => ({ label: "기본업무 확인받기", current: Math.min(1, clampCount(p.basicTasksConfirmed)), target: 1 }) },
  { feature: "bank", met: (p) => p.firstSalaryReceived && p.basicTasksConfirmed >= 2, floorDay: 4, activityReason: "기본업무 2번",
    requirement: (p) => ({ label: "기본업무 확인받기", current: Math.min(2, clampCount(p.basicTasksConfirmed)), target: 2 }) },
  { feature: "housing", met: (p) => p.firstSavingDone, floorDay: 9, activityReason: "첫 저축",
    requirement: (p) => ({ label: "은행에 처음 저축하기", current: p.firstSavingDone ? 1 : 0, target: 1 }) },
  { feature: "job_board", met: (p) => p.basicTasksConfirmed >= 3, floorDay: 8, activityReason: "기본업무 3번",
    requirement: (p) => ({ label: "기본업무 확인받기", current: Math.min(3, clampCount(p.basicTasksConfirmed)), target: 3 }) },
  { feature: "badges", met: (p) => p.badgesEarned >= 1, floorDay: null, activityReason: "첫 배지",
    requirement: (p) => ({ label: "새로운 경험으로 배지 받기", current: Math.min(1, clampCount(p.badgesEarned)), target: 1 }) },
  { feature: "competencies", met: (p) => p.distinctActivities >= 3, floorDay: 11, activityReason: "서로 다른 업무 3가지",
    requirement: (p) => ({ label: "서로 다른 업무 경험하기", current: Math.min(3, clampCount(p.distinctActivities)), target: 3 }) },
  { feature: "my_room", met: (p) => p.savingGoalReached || p.savings >= ECONOMY.myRoomSavingGoal, floorDay: null, activityReason: "저축 목표 달성",
    requirement: (p) => ({ label: "저축 목표(꿈)", current: Math.min(ECONOMY.myRoomSavingGoal, clampCount(p.savings)), target: ECONOMY.myRoomSavingGoal }) },
  { feature: "community_fund", met: (p) => p.postingsCompleted >= 1 && p.firstSavingDone, floorDay: 15, activityReason: "공고 업무와 저축 경험",
    requirement: (p) => ({ label: "공고 업무 1번 + 저축 1번", current: (p.postingsCompleted >= 1 ? 1 : 0) + (p.firstSavingDone ? 1 : 0), target: 2 }) },
  { feature: "voyage_log", met: () => false, floorDay: LAST_WEEK_DAY, activityReason: "마지막 주",
    requirement: (p) => ({ label: "마지막 주 월요일까지 지난 날", current: Math.min(LAST_WEEK_DAY, Math.max(0, p.day)), target: LAST_WEEK_DAY }) },
];

const RULE_BY_FEATURE = new Map(UNLOCK_RULES.map((rule) => [rule.feature, rule]));

export type UnlockDecision = { feature: FeatureKey; reason: string; byFloor: boolean };

/** 아직 열리지 않은 기능 중 지금 열려야 하는 것들 */
export function dueUnlocks(progress: ProgressSnapshot, unlocked: ReadonlySet<string>): UnlockDecision[] {
  const out: UnlockDecision[] = [];
  for (const rule of UNLOCK_RULES) {
    if (unlocked.has(rule.feature)) continue;
    if (rule.met(progress)) out.push({ feature: rule.feature, reason: rule.activityReason, byFloor: false });
    else if (rule.floorDay !== null && progress.day >= rule.floorDay) out.push({ feature: rule.feature, reason: `${dayLabel(rule.floorDay)} 함께 열린 항로`, byFloor: true });
  }
  return out;
}

export type LockInfo = Requirement & { floorDay: number | null };

export function requirementFor(feature: FeatureKey, progress: ProgressSnapshot): LockInfo {
  const rule = RULE_BY_FEATURE.get(feature)!;
  return { ...rule.requirement(progress), floorDay: rule.floorDay };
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
  const waiting = candidates.filter((c) => c.ratio < 1);
  const rank = (f: FeatureKey) => UNLOCK_RULES.findIndex((r) => r.feature === f);
  waiting.sort((a, b) => rank(a.feature) - rank(b.feature));
  const next: MenuEntry[] = waiting.slice(0, maxNext).map(({ feature, requirement }) => ({ feature, state: "next" as const, requirement }));
  // 원래 순서대로 보여 준다
  return [...open, ...next].sort((a, b) => FEATURES.indexOf(a.feature) - FEATURES.indexOf(b.feature));
}

/** 단계 이름은 캐릭터 칭호와 같다. 단계는 레벨로 정하고(hero.ts), 메뉴 해금과는 따로 움직인다 */
export function stageName(stage: number): string {
  return heroRank(stage).title;
}

export function featureLabel(feature: FeatureKey): string {
  return FEATURE_INFO[feature].label;
}
