import assert from "node:assert/strict";
import test from "node:test";
import { addDays, isMonday, programDay, schoolDate, voyageDay, voyageLabel, weekDates } from "../lib/odyssey/calendar.ts";
import { checkSaving, checkWithdrawal, settleWeek } from "../lib/odyssey/economy.ts";
import { dueUnlocks, growthStage, menuFor, type ProgressSnapshot } from "../lib/odyssey/unlocks.ts";
import { ECONOMY } from "../lib/odyssey/config.ts";

const START = "2027-03-08"; // 월요일

const fresh = (over: Partial<ProgressSnapshot> = {}): ProgressSnapshot => ({
  basicTasksConfirmed: 0, postingsCompleted: 0, distinctActivities: 0, firstSalaryReceived: false, firstSavingDone: false,
  savings: 0, savingGoalReached: false, badgesEarned: 0, donations: 0, day: 1, ...over,
});

test("40일 달력: 월요일 시작, 6주차 금요일이 D40", () => {
  assert.ok(isMonday(START));
  assert.equal(programDay(START, START), 1);
  const last = addDays(START, 39);
  const v = voyageDay(START, last);
  assert.equal(v.day, 40); assert.equal(v.week, 6); assert.equal(v.phase, "sailing"); assert.equal(v.payday, true); assert.equal(v.weekend, false);
  assert.equal(voyageDay(START, addDays(START, 40)).phase, "finished");
  assert.equal(voyageDay(START, addDays(START, 5)).weekend, true); // D6 토요일
  assert.equal(voyageLabel(voyageDay(START, addDays(START, -3))), "출항까지 3일");
  assert.equal(voyageLabel(voyageDay(START, addDays(START, 9))), "2주차 · D10");
  assert.deepEqual(weekDates(START, 2), { monday: "2027-03-15", friday: "2027-03-19", sunday: "2027-03-21" });
  assert.equal(voyageDay(null, START).phase, "before");
});

test("학교 날짜는 한국 시간 기준", () => {
  assert.equal(schoolDate(new Date("2027-03-07T15:30:00Z")), "2027-03-08"); // 한국 3/8 00:30
  assert.equal(schoolDate(new Date("2027-03-08T14:59:00Z")), "2027-03-08");
});

test("처음에는 아무 기능도 열리지 않고, 첫 월급에 지갑·은행이 열린다", () => {
  assert.deepEqual(dueUnlocks(fresh(), new Set()), []);
  const due = dueUnlocks(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, distinctActivities: 1 }), new Set());
  assert.deepEqual(due.map((d) => d.feature), ["wallet", "bank"]);
  assert.ok(due.every((d) => !d.byFloor));
});

test("요청서 시나리오 D 순서대로 해금", () => {
  const opened = new Set<string>();
  const step = (p: ProgressSnapshot) => { for (const d of dueUnlocks(p, opened)) opened.add(d.feature); return [...opened]; };
  step(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, distinctActivities: 1, day: 2 }));
  assert.deepEqual([...opened], ["wallet", "bank"]);
  step(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, distinctActivities: 1, firstSavingDone: true, savings: 500, day: 2 }));
  assert.ok(opened.has("housing"));
  step(fresh({ basicTasksConfirmed: 2, firstSalaryReceived: true, distinctActivities: 2, firstSavingDone: true, savings: 500, day: 4 }));
  assert.ok(opened.has("job_board")); assert.ok(!opened.has("competencies"));
  step(fresh({ basicTasksConfirmed: 3, postingsCompleted: 1, firstSalaryReceived: true, distinctActivities: 4, firstSavingDone: true, savings: 900, day: 9 }));
  assert.ok(opened.has("competencies")); assert.ok(opened.has("community_fund")); assert.ok(!opened.has("my_room"));
});

test("핵심 기능은 바닥일에 모두에게 열리고, 마이룸·배지는 열리지 않는다", () => {
  const due = dueUnlocks(fresh({ day: 22 }), new Set()).map((d) => d.feature);
  assert.deepEqual(due, ["wallet", "bank", "housing", "job_board", "competencies", "community_fund"]);
  assert.ok(dueUnlocks(fresh({ day: 22 }), new Set()).every((d) => d.byFloor));
  assert.ok(dueUnlocks(fresh({ day: 36 }), new Set()).some((d) => d.feature === "voyage_log"));
  assert.ok(!dueUnlocks(fresh({ day: 40 }), new Set()).some((d) => d.feature === "my_room" || d.feature === "badges"));
});

test("메뉴에는 열린 기능과 다음 기능 최대 2개만, 진행도와 함께", () => {
  const menu = menuFor(new Set(["wallet", "bank"]), fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true }));
  const next = menu.filter((m) => m.state === "next");
  assert.equal(next.length, 2);
  const jobs = next.find((m) => m.feature === "job_board");
  assert.ok(jobs && jobs.state === "next");
  assert.deepEqual([jobs.requirement.current, jobs.requirement.target], [1, 2]);
  assert.equal(menu.filter((m) => m.state === "open").length, 2);
});

test("조건을 채웠는데 선생님이 닫은 기능은 다음 기능으로 안내하지 않는다", () => {
  const menu = menuFor(new Set(["wallet", "bank"]), fresh({ basicTasksConfirmed: 2, firstSalaryReceived: true, badgesEarned: 2 }));
  assert.ok(!menu.some((m) => m.feature === "badges" || m.feature === "job_board"));
});

test("성장단계는 해금 범위를 따른다", () => {
  assert.equal(growthStage(new Set(), 0), 1);
  assert.equal(growthStage(new Set(["wallet", "bank"]), 0), 2);
  assert.equal(growthStage(new Set(["wallet", "bank", "job_board"]), 0), 3);
  const found = new Set(["wallet", "job_board", "competencies", "badges"]);
  assert.equal(growthStage(found, 0, 1), 4, "첫 배지만으로는 5단계가 되지 않음");
  assert.equal(growthStage(found, 0, 3), 5);
  assert.equal(growthStage(new Set([...found, "my_room"]), 0, 1), 5);
  assert.equal(growthStage(new Set(["wallet", "job_board", "competencies", "community_fund"]), 1), 6);
});

test("저축·출금 검사", () => {
  assert.equal(checkSaving(300, 800).ok, true);
  assert.equal(checkSaving(350, 800).ok, false);
  assert.equal(checkSaving(900, 800).ok, false);
  assert.equal(checkWithdrawal(200, 100).ok, false);
});

test("금요일 정산: 주급·주거비(2주차부터)·이자, 현금 부족이면 주거비를 받지 않고 표시", () => {
  assert.deepEqual(settleWeek({ week: 1, cash: 100, savings: 1000, tasksConfirmedThisWeek: 2, rent: 300 }),
    { salary: 800, rent: 0, interest: 20, cashAfter: 900, savingsAfter: 1020, flags: [] });
  assert.deepEqual(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 0, rent: 300 }).flags, ["no_task", "rent_shortage"]);
  assert.equal(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 1, rent: 300 }).cashAfter, 500);
});

/** 40일 동안 학생 한 명의 돈을 흉내 낸다. 매주 공고 1개(300꿈), 금요일마다 현금 중 일정 비율 저축. */
function simulate(saveRatio: number): number | null {
  let cash: number = ECONOMY.firstSalary; let savings = 0; // D1에 첫 월급
  const save = () => { const amount = Math.floor((cash * saveRatio) / 100) * 100; cash -= amount; savings += amount; };
  save();
  for (let week = 1; week <= 6; week += 1) {
    if (week >= 2) cash += 300;
    const r = settleWeek({ week, cash, savings, tasksConfirmedThisWeek: 2, rent: 300 });
    cash = r.cashAfter; savings = r.savingsAfter;
    save();
    if (savings >= ECONOMY.myRoomSavingGoal) return week;
  }
  return null;
}

test("경제 균형: 꾸준히 저축하면 3주차, 절반이면 4주차, 조금씩이면 5~6주차에 마이룸 목표에 닿는다", () => {
  assert.equal(simulate(0.8), 3);
  assert.equal(simulate(0.5), 4);
  const little = simulate(0.3);
  assert.ok(little !== null && little >= 5, `조금씩 저축: ${little}주차`);
  assert.equal(simulate(0.1), null, "거의 저축하지 않으면 40일 안에 닿지 않음(개인차 허용)");
});

test("조사는 받침에 맞춘다", async () => {
  const { josa } = await import("../lib/odyssey/config.ts");
  assert.equal(josa("지갑", "이", "가"), "지갑이");
  assert.equal(josa("은행", "이", "가"), "은행이");
  assert.equal(josa("나의 역량", "이", "가"), "나의 역량이");
  assert.equal(josa("마이룸", "이", "가"), "마이룸이");
  assert.equal(josa("기자", "으로", "로"), "기자로");
  assert.equal(josa("교사", "으로", "로"), "교사로");
  assert.equal(josa("상담사", "으로", "로"), "상담사로");
  assert.equal(josa("은행원", "으로", "로"), "은행원으로");
  assert.equal(josa("집·자리", "이", "가"), "집·자리가");
});
