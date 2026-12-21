import assert from "node:assert/strict";
import test from "node:test";
import { addDays, isMonday, paydayOfWeek, programDay, schoolDate, voyageDay, voyageLabel, weekDates, isSchoolDay } from "../lib/odyssey/calendar.ts";
import { checkSaving, checkWithdrawal, settleWeek } from "../lib/odyssey/economy.ts";
import { dueUnlocks, growthStage, menuFor, type ProgressSnapshot } from "../lib/odyssey/unlocks.ts";
import { ECONOMY, PROGRAM_DAYS } from "../lib/odyssey/config.ts";

const START = "2027-03-08"; // 월요일

const fresh = (over: Partial<ProgressSnapshot> = {}): ProgressSnapshot => ({
  basicTasksConfirmed: 0, postingsCompleted: 0, distinctActivities: 0, firstSalaryReceived: false, firstSavingDone: false,
  savings: 0, savingGoalReached: false, badgesEarned: 0, donations: 0, day: 1, ...over,
});

test("항해 달력: 월요일 시작, 7주차 금요일이 D47", () => {
  assert.ok(isMonday(START));
  assert.equal(programDay(START, START), 1);
  assert.equal(PROGRAM_DAYS, 47);
  const last = addDays(START, 46);
  const v = voyageDay(START, last);
  assert.equal(v.day, 47); assert.equal(v.week, 7); assert.equal(v.phase, "sailing"); assert.equal(v.payday, true); assert.equal(v.weekend, false);
  assert.equal(voyageDay(START, addDays(START, 47)).phase, "finished");
  assert.equal(addDays("2026-12-21", PROGRAM_DAYS - 1), "2027-02-05", "우리 반: 12/21 시작이면 2/5에 끝남");
  assert.equal(paydayOfWeek("2027-02-01"), "2027-02-04", "설 연휴(2/5)라 마지막 주 주급날은 목요일");
  assert.equal(voyageDay(START, addDays(START, 5)).weekend, true); // D6 토요일
  assert.equal(voyageLabel(voyageDay(START, addDays(START, -3))), "출항까지 3일");
  assert.equal(voyageLabel(voyageDay(START, addDays(START, 9))), "2주차 · D10");
  assert.deepEqual(weekDates(START, 2), { monday: "2027-03-15", friday: "2027-03-19", payday: "2027-03-19", sunday: "2027-03-21" });
  assert.equal(voyageDay(null, START).phase, "before");
});

test("학교 날짜는 한국 시간 기준", () => {
  assert.equal(schoolDate(new Date("2027-03-07T15:30:00Z")), "2027-03-08"); // 한국 3/8 00:30
  assert.equal(schoolDate(new Date("2027-03-08T14:59:00Z")), "2027-03-08");
});

test("처음에는 아무 기능도 열리지 않고, 첫 월급에는 지갑만 열린다", () => {
  assert.deepEqual(dueUnlocks(fresh(), new Set()), []);
  const due = dueUnlocks(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, distinctActivities: 1 }), new Set());
  assert.deepEqual(due.map((d) => d.feature), ["wallet"]);
  assert.ok(due.every((d) => !d.byFloor));
});

test("한 번에 하나씩: 활동을 마쳐도 열리는 날 전에는 기다린다", () => {
  const opened = new Set<string>();
  const step = (p: ProgressSnapshot) => { for (const d of dueUnlocks(p, opened)) opened.add(d.feature); return [...opened]; };
  const busy = { basicTasksConfirmed: 4, firstSalaryReceived: true, distinctActivities: 4, firstSavingDone: true, savings: 3000, badgesEarned: 1, postingsCompleted: 1 };
  assert.deepEqual(step(fresh({ ...busy, day: 2 })), ["wallet"], "D2: 다 해도 지갑만");
  assert.deepEqual(step(fresh({ ...busy, day: 3 })), ["wallet", "bank"]);
  assert.deepEqual(step(fresh({ ...busy, day: 8 })), ["wallet", "bank", "housing"]);
  step(fresh({ ...busy, day: 10 })); assert.ok(opened.has("job_board")); assert.ok(!opened.has("badges"));
  step(fresh({ ...busy, day: 12 })); assert.ok(opened.has("badges")); assert.ok(!opened.has("competencies"));
  step(fresh({ ...busy, day: 15 })); assert.ok(opened.has("competencies")); assert.ok(!opened.has("my_room"));
  step(fresh({ ...busy, day: 17 })); assert.ok(opened.has("my_room")); assert.ok(!opened.has("community_fund"));
  step(fresh({ ...busy, day: 19 })); assert.ok(opened.has("community_fund"));
});

test("기본업무 횟수가 모자라면 날이 되어도 바닥일까지 기다린다", () => {
  const opened = new Set(["wallet"]);
  assert.deepEqual(dueUnlocks(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, day: 4 }), opened), []);
  assert.deepEqual(dueUnlocks(fresh({ basicTasksConfirmed: 2, firstSalaryReceived: true, day: 4 }), opened).map((d) => d.feature), ["bank"]);
});

test("핵심 기능은 바닥일에 모두에게 열리고, 마이룸·배지는 열리지 않는다", () => {
  const at = (day: number) => dueUnlocks(fresh({ day }), new Set()).map((d) => d.feature);
  assert.deepEqual(at(3), ["wallet"]);
  assert.deepEqual(at(5), ["wallet", "bank"]);
  assert.deepEqual(at(24), ["wallet", "bank", "housing", "job_board", "competencies", "community_fund"]);
  assert.ok(dueUnlocks(fresh({ day: 24 }), new Set()).every((d) => d.byFloor));
  assert.ok(!at(42).includes("voyage_log"));
  assert.ok(at(43).includes("voyage_log"), "마지막 주 월요일");
  assert.ok(!at(47).some((f) => f === "my_room" || f === "badges"));
});

test("메뉴: 첫 주에는 다음 목표 1개, 그 뒤로는 2개, 사다리 순서대로", () => {
  const week1 = menuFor(new Set(["wallet"]), fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, day: 2 }));
  const next1 = week1.filter((m) => m.state === "next");
  assert.deepEqual(next1.map((m) => m.feature), ["bank"]);
  const bank = next1[0];
  assert.ok(bank.state === "next"); assert.deepEqual([bank.requirement.current, bank.requirement.target], [1, 2]);
  const week2 = menuFor(new Set(["wallet", "bank"]), fresh({ basicTasksConfirmed: 2, firstSalaryReceived: true, day: 9 }));
  assert.deepEqual(week2.filter((m) => m.state === "next").map((m) => m.feature), ["housing", "job_board"]);
});

test("할 일은 다 했는데 날을 기다리는 기능은 '열리는 날'과 함께 안내한다", () => {
  const menu = menuFor(new Set(["wallet"]), fresh({ basicTasksConfirmed: 2, firstSalaryReceived: true, day: 2 }));
  const bank = menu.find((m) => m.feature === "bank");
  assert.ok(bank && bank.state === "next");
  assert.equal(bank.requirement.waitingForDay, true); assert.equal(bank.requirement.openDay, 3);
});

test("조건을 채웠는데 선생님이 닫은 기능은 다음 기능으로 안내하지 않는다", () => {
  const menu = menuFor(new Set(["wallet", "bank"]), fresh({ basicTasksConfirmed: 4, firstSalaryReceived: true, badgesEarned: 2, day: 14 }));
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
    { salary: 0, rent: 0, interest: 20, cashAfter: 100, savingsAfter: 1020, flags: [] }, "1주차는 인턴 주간: 주급 없음");
  assert.deepEqual(settleWeek({ week: 1, cash: 0, savings: 0, tasksConfirmedThisWeek: 0, rent: 0 }).flags, [], "인턴 주간엔 업무 없음 표시도 없음");
  assert.deepEqual(settleWeek({ week: 2, cash: 100, savings: 1000, tasksConfirmedThisWeek: 2, rent: 300 }),
    { salary: 1000, rent: 300, interest: 20, cashAfter: 800, savingsAfter: 1020, flags: [] });
  assert.deepEqual(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 0, rent: 300 }).flags, ["no_task", "rent_shortage"]);
  assert.equal(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 1, rent: 300 }).cashAfter, 700);
});

/** 실제 일정(12/23 시작, 2/5 마침)대로 학생 한 명의 돈을 흉내 낸다. 매일 출석, 공고는 3주차부터 매주 1개(400꿈)일 때와 없을 때, 주급날마다 현금 중 일정 비율 저축. */
const SCHOOL_DAYS_BY_WEEK = [2, 4, 5, 5, 5, 5, 4];
function simulate(saveRatio: number, posting = 0): number | null {
  let cash = 0; let savings = 0; // 첫 월급 없음, 1주차는 인턴(출석 꿈만)
  const save = () => { const amount = Math.floor((cash * saveRatio) / 100) * 100; cash -= amount; savings += amount; };
  save();
  for (let week = 1; week <= SCHOOL_DAYS_BY_WEEK.length; week += 1) {
    cash += ECONOMY.attendanceReward * SCHOOL_DAYS_BY_WEEK[week - 1];
    if (week >= 3) cash += posting;
    const r = settleWeek({ week, cash, savings, tasksConfirmedThisWeek: 2, rent: ECONOMY.weeklyRent });
    cash = r.cashAfter; savings = r.savingsAfter;
    save();
    if (savings >= ECONOMY.myRoomSavingGoal) return week;
  }
  return null;
}

test("경제 균형(1주차 인턴, 7주): 꾸준히 저축하면 4주차, 절반이면 4~5주차, 조금씩이면 6주차에 마이룸 목표에 닿는다", () => {
  assert.equal(simulate(0.8), 4);
  assert.equal(simulate(0.5), 5);
  assert.equal(simulate(0.5, 400), 4, "공고 보수를 받으면 한 주 빨라짐");
  assert.equal(simulate(0.3), 6);
  assert.equal(simulate(0.1), null, "거의 저축하지 않으면 끝날 때까지 닿지 않음(개인차 허용)");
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

test("주급날: 그 주 마지막 등교일(금요일이 공휴일이면 목요일)", () => {
  // 6학년 1반: 2026-12-21(월) 출항. 12/25 성탄절, 1/1 새해 첫날이 모두 금요일
  assert.equal(weekDates("2026-12-21", 1).payday, "2026-12-24", "1주차는 목요일");
  assert.equal(weekDates("2026-12-21", 2).payday, "2026-12-31", "2주차도 목요일");
  assert.equal(weekDates("2026-12-21", 3).payday, "2027-01-08", "3주차는 금요일");
  assert.equal(voyageDay("2026-12-21", "2026-12-24").payday, true);
  assert.equal(voyageDay("2026-12-21", "2026-12-25").payday, false);
  assert.equal(isSchoolDay("2026-12-25"), false);
  assert.equal(isSchoolDay("2026-12-24"), true);
});
