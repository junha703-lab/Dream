// 캐릭터 시트에 필요한 값(레벨·경험치·능력치)을 한 번에 모은다.
import type { Db } from "../db/client.ts";
import { COMPETENCIES } from "../../odyssey/config.ts";
import { HERO_STATS, heroLevel, heroRank, heroXp } from "../../odyssey/hero.ts";
import type { ProgressSnapshot } from "../../odyssey/unlocks.ts";
import { competencyTotals } from "./progress.ts";

export async function heroSheet(db: Db, studentId: string, stage: number, progress: ProgressSnapshot) {
  const totals = await competencyTotals(db, studentId);
  const stats = COMPETENCIES.map((c) => ({ key: c.key, name: c.name, stat: HERO_STATS[c.key]?.stat ?? c.name, code: HERO_STATS[c.key]?.code ?? "", description: c.description, color: c.color, value: totals[c.key] ?? 0 }));
  const points = stats.reduce((sum, s) => sum + s.value, 0);
  const xp = heroXp({ competencyPoints: points, badges: progress.badgesEarned, distinctActivities: progress.distinctActivities });
  return { stage, rank: heroRank(stage), xp, ...heroLevel(xp), stats };
}
export type HeroSheet = Awaited<ReturnType<typeof heroSheet>>;
