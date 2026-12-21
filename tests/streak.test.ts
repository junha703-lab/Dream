import assert from "node:assert/strict";
import test from "node:test";
import { attendanceStreak, weekPath } from "../lib/odyssey/streak.ts";

test("연속 출석: 주말·공휴일은 건너뛰고, 아직 안 한 오늘은 어제부터 센다", () => {
  const start = "2026-12-21";
  const days = new Set(["2026-12-23", "2026-12-24", "2026-12-28", "2026-12-29"]);
  assert.equal(attendanceStreak(days, "2026-12-29", start), 4, "크리스마스(공휴일)와 주말을 건너뜀");
  assert.equal(attendanceStreak(days, "2026-12-30", start), 4, "오늘 아직 안 했으면 어제까지");
  assert.equal(attendanceStreak(days, "2026-12-31", start), 0, "어제 빠지면 0");
  assert.equal(attendanceStreak(new Set(), "2026-12-23", start), 0);
});

test("이번 주 항로: 지난 날·오늘·다가올 날·공휴일·주급날", () => {
  const nodes = weekPath("2026-12-21", 1, "2026-12-23", new Set(["2026-12-23"]));
  assert.deepEqual(nodes.map((n) => n.state), ["past", "past", "today", "future", "holiday"]);
  assert.deepEqual(nodes.map((n) => n.payday), [false, false, false, true, false], "성탄절 주는 목요일이 주급날");
  assert.deepEqual(weekPath("2026-12-21", 2, "2026-12-30", new Set(["2026-12-28"])).map((n) => n.state), ["done", "past", "today", "future", "holiday"], "1월 1일은 쉬는 날");
});
