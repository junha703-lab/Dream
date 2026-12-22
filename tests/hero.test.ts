import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_GEAR, MAX_LEVEL, STAT_MAX, radarScale, heroLevel, heroRank, heroXp, xpForLevel } from "../lib/odyssey/hero.ts";

test("경험치는 확인받은 역량 점수·배지·서로 다른 일로 쌓인다", () => {
  assert.equal(heroXp({ competencyPoints: 0, badges: 0, distinctActivities: 0 }), 0);
  assert.equal(heroXp({ competencyPoints: 3, badges: 1, distinctActivities: 2 }), 30 + 30 + 30);
  assert.equal(heroXp({ competencyPoints: -5, badges: Number.NaN, distinctActivities: 1.7 }), 15);
});

test("레벨 문턱은 0, 40, 120, 240 …", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(xpForLevel), [0, 40, 120, 240, 400]);
  assert.deepEqual(heroLevel(0), { level: 1, current: 0, need: 40, pct: 0 });
  assert.deepEqual(heroLevel(39), { level: 1, current: 39, need: 40, pct: 98 });
  assert.deepEqual(heroLevel(40), { level: 2, current: 0, need: 80, pct: 0 });
  assert.equal(heroLevel(250).level, 4);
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
