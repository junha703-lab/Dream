// 배지 규칙. 배지는 레벨이나 순위가 아니라 "내가 해 본 경험"의 기록이다. 한 번 받으면 사라지지 않는다.
import { ECONOMY } from "./config.ts";
import type { Requirement } from "./unlocks.ts";

export const BADGES = [
  "steady", "attendance", "retry", "challenger",
  "first_job", "care", "maker", "info", "design", "organizer", "environment", "explorer", "world_tour", "new_job", "second_job",
  "finance", "habit", "interest", "saving", "big_saver", "citizen",
  "communication", "reviewer", "community",
  "thinker", "six_powers",
] as const;
/** 배지 화면에서 묶어 보여 주는 순서 */
export const BADGE_GROUPS = [
  { key: "effort", name: "꾸준함과 도전" }, { key: "career", name: "직업 탐험" }, { key: "money", name: "돈 관리" },
  { key: "together", name: "함께하는 힘" }, { key: "grow", name: "생각과 성장" },
] as const;
export type BadgeGroup = (typeof BADGE_GROUPS)[number]["key"];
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
  /** 출석한 날 수(취소한 날은 빼고) */
  attendedDays: number;
  /** 돌려받은 업무를 다시 해서 확인받은 적이 있는 업무 수 */
  retriedTasks: number;
  /** 저축한 서로 다른 주 수 */
  savingWeeks: number;
  interestTimes: number;
  rentTimes: number;
  /** 친구 기록을 확인해 준 수 */
  friendReviews: number;
  /** 이번 주 생각을 쓴 주 수 */
  reflectionWeeks: number;
  /** 두 번째로 많이 해 본 직업에서 확인받은 기본업무 수(직업이 하나면 0) */
  secondJobTasks: number;
  /** 3점 넘게 쌓인 역량 수 */
  grownCompetencies: number;
};

type BadgeInfo = { group: BadgeGroup; name: string; icon: string; description: string; howTo: string; requirement: (s: BadgeStats) => Requirement };

const upTo = (label: string, current: number, target: number): Requirement => ({ label, current: Math.min(target, Math.max(0, current)), target });

export const BADGE_INFO: Record<BadgeKey, BadgeInfo> = {
  steady: { group: "effort", name: "꾸준한 일꾼", icon: "🌟", description: "맡은 기본업무를 열 번이나 해냈어요.", howTo: "내 직업의 기본업무를 10번 확인받아요.",
    requirement: (s) => upTo("기본업무 확인받기", s.basicTasksConfirmed, 10) },
  first_job: { group: "career", name: "첫 공고 경험", icon: "🚀", description: "첫 공고 업무를 끝까지 해냈어요.", howTo: "공고 업무를 하나 끝내고 확인받아요.",
    requirement: (s) => upTo("공고 업무", s.postingsCompleted, 1) },
  finance: { group: "money", name: "금융 경험", icon: "🏦", description: "번 돈의 일부를 직접 저축해 봤어요.", howTo: "은행에서 처음으로 저축해요.",
    requirement: (s) => upTo("저축하기", s.firstSavingDone ? 1 : 0, 1) },
  maker: { group: "career", name: "제작 경험", icon: "🛠️", description: "만들고 해결하는 공고 업무를 해냈어요.", howTo: "'만들고 해결하는 일' 공고를 하나 끝내요.",
    requirement: (s) => upTo("만들고 해결하는 공고", s.postingsByWorld.make ?? 0, 1) },
  design: { group: "career", name: "표현 경험", icon: "🎨", description: "알리고 표현하는 공고 업무를 두 번 해냈어요.", howTo: "'알리고 표현하는 일' 공고를 두 번 끝내요.",
    requirement: (s) => upTo("알리고 표현하는 공고", s.postingsByWorld.express ?? 0, 2) },
  communication: { group: "together", name: "소통 경험", icon: "🎙️", description: "협력적 소통의 힘을 여러 번 썼어요.", howTo: "친구와 함께하는 일로 협력적 소통을 10만큼 쌓아요.",
    requirement: (s) => upTo("협력적 소통", s.communicationPoints, 10) },
  explorer: { group: "career", name: "탐험가", icon: "🧭", description: "서로 다른 세 직업 세계를 경험했어요.", howTo: "기본직업과 다른 세계의 공고에도 도전해요.",
    requirement: (s) => upTo("직업 세계", s.worldsExperienced, 3) },
  saving: { group: "money", name: "저축 목표", icon: "🌱", description: "저축 목표에 닿았어요.", howTo: `저축을 ${ECONOMY.myRoomSavingGoal.toLocaleString("ko-KR")}꿈까지 모아요.`,
    requirement: (s) => upTo("저축한 꿈", s.savingGoalReached ? ECONOMY.myRoomSavingGoal : s.savings, ECONOMY.myRoomSavingGoal) },
  community: { group: "together", name: "공동체 기여", icon: "🤝", description: "공동체기금에 두 번 이상 참여했어요.", howTo: "공동체기금에 두 번 참여해요.",
    requirement: (s) => upTo("공동체기금 참여", s.donations, 2) },
  attendance: { group: "effort", name: "성실한 출석", icon: "📅", description: "열흘 동안 스스로 출석했어요. 약속을 지키는 힘이에요.", howTo: "학교 오는 날 아침에 10번 출석해요.",
    requirement: (s) => upTo("출석한 날", s.attendedDays, 10) },
  retry: { group: "effort", name: "다시 도전", icon: "🔁", description: "돌려받은 업무를 고쳐서 끝내 해냈어요.", howTo: "돌려받은 업무를 다시 하고 확인받아요.",
    requirement: (s) => upTo("다시 해낸 업무", s.retriedTasks, 1) },
  challenger: { group: "effort", name: "도전하는 일꾼", icon: "🔥", description: "내 직업이 아닌 일에 다섯 번이나 도전했어요.", howTo: "공고 업무를 5번 끝내요.",
    requirement: (s) => upTo("공고 업무", s.postingsCompleted, 5) },
  care: { group: "career", name: "돌봄 경험", icon: "💗", description: "사람을 돕는 공고 업무를 해냈어요.", howTo: "'사람을 돕는 일' 공고를 하나 끝내요.",
    requirement: (s) => upTo("사람을 돕는 공고", s.postingsByWorld.help ?? 0, 1) },
  info: { group: "career", name: "정보 경험", icon: "📊", description: "정보와 돈을 다루는 공고 업무를 해냈어요.", howTo: "'정보와 돈을 다루는 일' 공고를 하나 끝내요.",
    requirement: (s) => upTo("정보를 다루는 공고", s.postingsByWorld.info ?? 0, 1) },
  organizer: { group: "career", name: "운영 경험", icon: "📋", description: "사람과 일정을 잇는 공고 업무를 해냈어요.", howTo: "'조직하고 운영하는 일' 공고를 하나 끝내요.",
    requirement: (s) => upTo("운영하는 공고", s.postingsByWorld.organize ?? 0, 1) },
  environment: { group: "career", name: "환경 경험", icon: "🌿", description: "우리 공간을 돌보는 공고 업무를 해냈어요.", howTo: "'환경과 공간을 관리하는 일' 공고를 하나 끝내요.",
    requirement: (s) => upTo("공간을 돌보는 공고", s.postingsByWorld.space ?? 0, 1) },
  world_tour: { group: "career", name: "세계 일주", icon: "🌏", description: "직업 세계 여섯 곳 가운데 다섯 곳을 경험했어요.", howTo: "여러 세계의 공고에 두루 도전해요.",
    requirement: (s) => upTo("직업 세계", s.worldsExperienced, 5) },
  new_job: { group: "career", name: "새로운 출발", icon: "🌅", description: "익숙한 일을 떠나 새 직업에 도전했어요.", howTo: "5주차 월요일에 열리는 '새 직업 찾기'에서 직업을 바꿔요.",
    requirement: () => ({ label: "직업 바꾸기", current: 0, target: 1 }) },
  second_job: { group: "career", name: "두 직업 전문가", icon: "🎓", description: "서로 다른 두 직업의 일을 충분히 해 봤어요.", howTo: "두 직업에서 기본업무를 5번씩 확인받아요.",
    requirement: (s) => upTo("두 번째 직업의 업무", s.secondJobTasks, 5) },
  habit: { group: "money", name: "저축 습관", icon: "🐷", description: "한 번이 아니라 여러 주에 걸쳐 저축했어요.", howTo: "서로 다른 3주에 저축해요.",
    requirement: (s) => upTo("저축한 주", s.savingWeeks, 3) },
  interest: { group: "money", name: "이자의 발견", icon: "📈", description: "저축한 돈에 붙은 이자를 처음 받았어요.", howTo: "저축해 두고 주급날을 맞아요.",
    requirement: (s) => upTo("이자 받기", s.interestTimes, 1) },
  big_saver: { group: "money", name: "큰 꿈 저금통", icon: "🏆", description: "쓰고 싶은 마음을 조절해 큰돈을 모았어요.", howTo: `저축을 ${ECONOMY.bigSavingGoal.toLocaleString("ko-KR")}꿈까지 모아요.`,
    requirement: (s) => upTo("저축한 꿈", s.savings, ECONOMY.bigSavingGoal) },
  citizen: { group: "money", name: "성실한 시민", icon: "🏛️", description: "맡은 세금을 세 번 빠짐없이 냈어요.", howTo: "주거비(세금)를 3번 내요.",
    requirement: (s) => upTo("세금 내기", s.rentTimes, 3) },
  reviewer: { group: "together", name: "믿음직한 확인자", icon: "🔎", description: "친구가 한 일을 꼼꼼히 살펴봐 주었어요.", howTo: "친구가 부탁한 기록을 3번 살펴보고 확인해요.",
    requirement: (s) => upTo("친구 기록 확인", s.friendReviews, 3) },
  thinker: { group: "grow", name: "생각하는 탐험가", icon: "💡", description: "일하며 든 생각을 세 주 동안 글로 남겼어요.", howTo: "이번 주 생각을 3주 써요.",
    requirement: (s) => upTo("생각을 쓴 주", s.reflectionWeeks, 3) },
  six_powers: { group: "grow", name: "골고루 성장", icon: "🌈", description: "여섯 가지 힘을 모두 골고루 길렀어요.", howTo: "여섯 가지 역량을 모두 3점 이상 쌓아요.",
    requirement: (s) => upTo("3점이 넘은 역량", s.grownCompetencies, 6) },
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
