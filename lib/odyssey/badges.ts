// 배지 규칙. 배지는 레벨이나 순위가 아니라 "내가 해 본 경험"의 기록이다. 한 번 받으면 사라지지 않는다.
import { ECONOMY } from "./config.ts";
import type { Requirement } from "./unlocks.ts";

export const BADGES = ["steady", "first_job", "finance", "maker", "design", "communication", "explorer", "saving", "community"] as const;
export type BadgeKey = (typeof BADGES)[number];
export function isBadgeKey(value: string): value is BadgeKey {
  return (BADGES as readonly string[]).includes(value);
}

export type BadgeStats = {
  /** 확인받은 기본업무 수 */
  basicTasksConfirmed: number;
  /** 확인받은 공고 업무 수 */
  postingsCompleted: number;
  /** 직업 세계별로 확인받은 공고 업무 수 */
  postingsByWorld: Record<string, number>;
  /** 기본업무와 공고로 경험한 서로 다른 직업 세계 수 */
  worldsExperienced: number;
  /** 저축을 해 본 적이 있는지 */
  firstSavingDone: boolean;
  savings: number;
  savingGoalReached: boolean;
  communicationPoints: number;
  donations: number;
};

type BadgeInfo = { name: string; icon: string; description: string; howTo: string; requirement: (s: BadgeStats) => Requirement };

const upTo = (label: string, current: number, target: number): Requirement => ({ label, current: Math.min(target, Math.max(0, current)), target });

export const BADGE_INFO: Record<BadgeKey, BadgeInfo> = {
  steady: { name: "꾸준한 일꾼", icon: "🌟", description: "맡은 기본업무를 열 번이나 해냈어요.", howTo: "내 직업의 기본업무를 10번 확인받아요.",
    requirement: (s) => upTo("기본업무 확인받기", s.basicTasksConfirmed, 10) },
  first_job: { name: "첫 공고 경험", icon: "🚀", description: "첫 공고 업무를 끝까지 해냈어요.", howTo: "공고 업무를 하나 끝내고 확인받아요.",
    requirement: (s) => upTo("공고 업무", s.postingsCompleted, 1) },
  finance: { name: "금융 경험", icon: "🏦", description: "번 돈의 일부를 직접 저축해 봤어요.", howTo: "은행에서 처음으로 저축해요.",
    requirement: (s) => upTo("저축하기", s.firstSavingDone ? 1 : 0, 1) },
  maker: { name: "제작 경험", icon: "🛠️", description: "만들고 해결하는 공고 업무를 해냈어요.", howTo: "'만들고 해결하는 일' 공고를 하나 끝내요.",
    requirement: (s) => upTo("만들고 해결하는 공고", s.postingsByWorld.make ?? 0, 1) },
  design: { name: "표현 경험", icon: "🎨", description: "알리고 표현하는 공고 업무를 두 번 해냈어요.", howTo: "'알리고 표현하는 일' 공고를 두 번 끝내요.",
    requirement: (s) => upTo("알리고 표현하는 공고", s.postingsByWorld.express ?? 0, 2) },
  communication: { name: "소통 경험", icon: "🎙️", description: "협력적 소통의 힘을 여러 번 썼어요.", howTo: "친구와 함께하는 일로 협력적 소통을 10만큼 쌓아요.",
    requirement: (s) => upTo("협력적 소통", s.communicationPoints, 10) },
  explorer: { name: "탐험가", icon: "🧭", description: "서로 다른 세 직업 세계를 경험했어요.", howTo: "기본직업과 다른 세계의 공고에도 도전해요.",
    requirement: (s) => upTo("직업 세계", s.worldsExperienced, 3) },
  saving: { name: "저축 목표", icon: "🌱", description: "저축 목표에 닿았어요.", howTo: `저축을 ${ECONOMY.myRoomSavingGoal.toLocaleString("ko-KR")}꿈까지 모아요.`,
    requirement: (s) => upTo("저축한 꿈", s.savingGoalReached ? ECONOMY.myRoomSavingGoal : s.savings, ECONOMY.myRoomSavingGoal) },
  community: { name: "공동체 기여", icon: "🤝", description: "공동체기금에 두 번 이상 참여했어요.", howTo: "공동체기금에 두 번 참여해요.",
    requirement: (s) => upTo("공동체기금 참여", s.donations, 2) },
};

/** 대표 배지 정보. 고르지 않았거나 알 수 없는 값이면 null */
export function badgeFor(key: string | null | undefined): BadgeInfo | null {
  return key && isBadgeKey(key) ? BADGE_INFO[key] : null;
}

/** 조건을 채웠지만 아직 받지 않은 배지 */
export function dueBadges(stats: BadgeStats, earned: ReadonlySet<string>): BadgeKey[] {
  return BADGES.filter((key) => {
    if (earned.has(key)) return false;
    const r = BADGE_INFO[key].requirement(stats);
    return r.current >= r.target;
  });
}
