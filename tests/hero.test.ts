import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_GEAR, MAX_LEVEL, growthStage, levelForStage, stageForLevel, STAT_MAX, radarScale, heroLevel, heroRank, heroXp, xpForLevel } from "../lib/odyssey/hero.ts";

test("경험치는 번 꿈 20꿈마다 1, 확인받은 활동 1번마다 20", () => {
  const src = { earned: 0, basicTasksConfirmed: 0, postingsCompleted: 0, workDays: 5 };
  assert.equal(heroXp(src), 0);
  assert.equal(heroXp({ ...src, earned: 1250, basicTasksConfirmed: 5, postingsCompleted: 1 }), 62 + 120);
  assert.equal(heroXp({ ...src, earned: -50, basicTasksConfirmed: Number.NaN }), 0);
});

test("레벨 문턱은 16, 18, 20 …씩 늘고, 5레벨마다 한 단계 오른다", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 10, 25, 30].map(xpForLevel), [0, 16, 34, 54, 76, 216, 936, 1276]);
  assert.deepEqual(heroLevel(15), { level: 1, current: 15, need: 16, pct: 94 });
  assert.deepEqual(heroLevel(16), { level: 2, current: 0, need: 18, pct: 0 });
  assert.deepEqual([1, 4, 5, 9, 10, 15, 20, 24, 25, 30].map(stageForLevel), [1, 1, 2, 2, 3, 4, 5, 5, 6, 6]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(levelForStage), [1, 5, 10, 15, 20, 25]);
});

test("하루 만에는 2단계가 되지 않는다", () => {
  const firstDay = { earned: 50, basicTasksConfirmed: 2, postingsCompleted: 0, workDays: 1 };
  assert.equal(heroLevel(heroXp(firstDay)).level, 3, "첫날에도 레벨은 오른다");
  assert.equal(growthStage({ ...firstDay, earned: 5000, postingsCompleted: 3 }), 1, "주급날에 처음 와도");
  assert.equal(growthStage({ ...firstDay, earned: 100, basicTasksConfirmed: 4, workDays: 2 }), 2);
});

test("최고 레벨에서 멈춘다", () => {
  const top = heroLevel(10_000_000);
  assert.equal(top.level, MAX_LEVEL);
  assert.equal(top.pct, 100);
});

test("육각형 바깥 선은 10 → 20 → 50 → 100점으로 넓어진다", () => {
  assert.equal(STAT_MAX, 100);
  assert.deepEqual([0, 10, 11, 21, 50, 51, 100, 140].map(radarScale), [10, 10, 20, 50, 50, 100, 100, 100]);
});

test("성장단계마다 칭호와 테두리 등급이 오른다", () => {
  assert.equal(heroRank(1).title, "견습 선원");
  assert.equal(heroRank(6).tier, "legend");
  assert.equal(heroRank(0).title, "견습 선원");
  assert.equal(heroRank(99).title, "함대의 선장");
  assert.deepEqual(HERO_GEAR.map((g) => g.stage), [2, 3, 4, 5, 6]);
});

test("6역량마다 서로 다른 게임 능력치 이름이 있다", async () => {
  const { HERO_STATS } = await import("../lib/odyssey/hero.ts");
  const { COMPETENCIES } = await import("../lib/odyssey/config.ts");
  for (const c of COMPETENCIES) assert.ok(HERO_STATS[c.key], c.key);
  assert.equal(new Set(Object.values(HERO_STATS).map((s) => s.stat)).size, COMPETENCIES.length);
});
