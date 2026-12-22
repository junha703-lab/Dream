// 캐릭터 성장(RPG 느낌) 규칙. 순위가 아니라 "내가 얼마나 해 봤는지"를 레벨·경험치로 보여 준다.
// 순수 함수라 DB 없이 테스트한다.

/**
 * 경험치 = 지금까지 번 꿈(출석·주급·공고 보수·이자·안전 보너스) 20꿈마다 1 + 확인받은 업무·공고 1번마다 20.
 * 번 꿈만 세므로 돈을 쓰거나 벌금을 내도 레벨이 내려가지 않는다.
 */
export const XP_RULE = { dreamsPerXp: 20, perActivity: 20 } as const;

export type XpSource = { earned: number; basicTasksConfirmed: number; postingsCompleted: number; workDays: number };

export const MAX_LEVEL = 30;
/** 5레벨마다 한 단계: Lv.5 → 2단계, Lv.10 → 3단계 … Lv.25 → 6단계 */
export const LEVELS_PER_STAGE = 5;

/** 레벨 L에 닿는 데 필요한 누적 경험치. 다음 레벨까지 16, 18, 20 … 으로 조금씩 늘어 초반에 자주 오른다 */
export function xpForLevel(level: number): number {
  const l = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  return 16 * (l - 1) + (l - 1) * (l - 2);
}

export function heroXp(input: XpSource): number {
  const n = (v: number) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const xp = Math.floor(n(input.earned) / XP_RULE.dreamsPerXp) + (n(input.basicTasksConfirmed) + n(input.postingsCompleted)) * XP_RULE.perActivity;
  // 서로 다른 날 이틀은 일해야 2단계가 된다(전학 온 날이 주급날이어도 하루 만에 오르지 않게)
  return n(input.workDays) < 2 ? Math.min(xp, xpForLevel(LEVELS_PER_STAGE) - 1) : xp;
}

export function heroLevel(xp: number): { level: number; current: number; need: number; pct: number } {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level += 1;
  if (level === MAX_LEVEL) return { level, current: 0, need: 0, pct: 100 };
  const base = xpForLevel(level);
  const need = xpForLevel(level + 1) - base;
  const current = Math.max(0, xp - base);
  return { level, current, need, pct: Math.min(100, Math.round((current / need) * 100)) };
}

/** 레벨에 따른 성장단계(1~6) */
export function stageForLevel(level: number): number {
  return Math.min(6, Math.max(1, Math.floor(level / LEVELS_PER_STAGE) + 1));
}
/** 이 단계가 되는 레벨 */
export const levelForStage = (stage: number): number => (stage <= 1 ? 1 : (stage - 1) * LEVELS_PER_STAGE);

export function growthStage(progress: XpSource): number {
  return stageForLevel(heroLevel(heroXp(progress)).level);
}

/** 성장단계(1~6)에 따른 칭호와 테두리 등급 */
export const HERO_RANKS = [
  { title: "견습 선원", tier: "bronze" },
  { title: "갑판 선원", tier: "bronze" },
  { title: "항로 탐험가", tier: "silver" },
  { title: "숙련 탐험가", tier: "silver" },
  { title: "섬의 개척자", tier: "gold" },
  { title: "함대의 선장", tier: "legend" },
] as const;
export type HeroTier = (typeof HERO_RANKS)[number]["tier"];

export function heroRank(stage: number) {
  return HERO_RANKS[Math.min(HERO_RANKS.length, Math.max(1, Math.floor(stage) || 1)) - 1];
}

/** 성장단계마다 캐릭터에 더해지는 장비 */
export const HERO_GEAR = [
  { stage: 2, name: "가죽 허리띠" },
  { stage: 3, name: "탐험가 코트" },
  { stage: 4, name: "나침반 견장" },
  { stage: 5, name: "개척자 망토" },
  { stage: 6, name: "선장 모자" },
] as const;

/**
 * 능력치 최대치. 학교 오는 날이 32일이고 업무 한 번에 대표 능력치가 2점 오르므로,
 * 하루 한 번이면 60점 남짓, 거의 날마다 두 번씩 해야 100점에 닿는다.
 */
export const STAT_MAX = 100;

/** 육각형 바깥 선의 점수. 처음부터 100점 기준이면 모양이 점처럼 작아서 10 → 20 → 50 → 100으로 넓혀 간다 */
export function radarScale(top: number): number {
  return [10, 20, 50].find((s) => top <= s) ?? STAT_MAX;
}

/** 6역량을 게임 능력치 이름으로 바꿔 보여 준다(원래 역량 이름은 툴팁·아래 설명으로) */
export const HERO_STATS: Record<string, { stat: string; code: string }> = {
  self_management: { stat: "끈기", code: "END" },
  knowledge_information: { stat: "지력", code: "INT" },
  creative_thinking: { stat: "영감", code: "INS" },
  aesthetic_emotion: { stat: "매력", code: "CHA" },
  collaborative_communication: { stat: "교감", code: "SYN" },
  community: { stat: "신뢰", code: "TRU" },
};
