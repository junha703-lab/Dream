import assert from "node:assert/strict";
import test from "node:test";
import { addDays, isMonday, paydayOfWeek, programDay, schoolDate, voyageDay, voyageLabel, weekDates, isSchoolDay } from "../lib/odyssey/calendar.ts";
import { checkSaving, checkWithdrawal, settleWeek } from "../lib/odyssey/economy.ts";
import { dueUnlocks, menuFor, type ProgressSnapshot } from "../lib/odyssey/unlocks.ts";
import { ECONOMY, PROGRAM_DAYS } from "../lib/odyssey/config.ts";

const START = "2027-03-08"; // 월요일
/** 처음부터 열려 있는 기능 */
const BASE = new Set(["competencies"]);

const fresh = (over: Partial<ProgressSnapshot> = {}): ProgressSnapshot => ({
  basicTasksConfirmed: 0, postingsCompleted: 0, distinctActivities: 0, firstSalaryReceived: false, firstSavingDone: false,
  savings: 0, savingGoalReached: false, badgesEarned: 0, donations: 0, earned: 0, workDays: 0, day: 1, ...over,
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
  assert.equal(voyageLabel(voyageDay(START, addDays(START, 9))), "2주차 수요일");
  assert.deepEqual(weekDates(START, 2), { monday: "2027-03-15", friday: "2027-03-19", payday: "2027-03-19", sunday: "2027-03-21" });
  assert.equal(voyageDay(null, START).phase, "before");
});

test("학교 날짜는 한국 시간 기준", () => {
  assert.equal(schoolDate(new Date("2027-03-07T15:30:00Z")), "2027-03-08"); // 한국 3/8 00:30
  assert.equal(schoolDate(new Date("2027-03-08T14:59:00Z")), "2027-03-08");
});

test("처음에는 아무 기능도 열리지 않고, 첫 월급에는 지갑만 열린다", () => {
  assert.deepEqual(dueUnlocks(fresh(), new Set()).map((d) => d.feature), ["competencies"], "나의 역량만 처음부터");
  assert.deepEqual(dueUnlocks(fresh(), BASE), []);
  const due = dueUnlocks(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, distinctActivities: 1 }), BASE);
  assert.deepEqual(due.map((d) => d.feature), ["wallet"]);
  assert.ok(due.every((d) => !d.byFloor));
});

test("할 일을 해내면 날짜와 상관없이 바로 열린다: 저축 목표에 닿으면 첫 주에도 마이룸", () => {
  const due = (p: Partial<ProgressSnapshot>) => dueUnlocks(fresh({ day: 1, ...p }), BASE).map((d) => d.feature);
  assert.deepEqual(due({ basicTasksConfirmed: 2, firstSalaryReceived: true }), ["wallet", "bank"]);
  assert.deepEqual(due({ basicTasksConfirmed: 3, firstSalaryReceived: true, distinctActivities: 3 }), ["wallet", "bank", "job_board"]);
  assert.deepEqual(due({ firstSavingDone: true, savings: ECONOMY.myRoomSavingGoal - 100 }), ["housing"]);
  assert.deepEqual(due({ firstSavingDone: true, savings: ECONOMY.myRoomSavingGoal }), ["housing", "my_room"]);
  assert.deepEqual(due({ firstSavingDone: true, postingsCompleted: 1 }), ["housing", "community_fund"]);
});

test("기본업무 횟수가 모자라면 날이 되어도 바닥일까지 기다린다", () => {
  const opened = new Set(["competencies", "wallet"]);
  assert.deepEqual(dueUnlocks(fresh({ basicTasksConfirmed: 1, firstSalaryReceived: true, day: 3 }), opened), []);
  assert.deepEqual(dueUnlocks(fresh({ basicTasksConfirmed: 2, firstSalaryReceived: true, day: 3 }), opened).map((d) => d.feature), ["bank"]);
});

test("핵심 기능은 바닥일에 모두에게 열리고, 일자리 공고·마이룸·배지는 열리지 않는다", () => {
  const at = (day: number) => dueUnlocks(fresh({ day }), BASE).map((d) => d.feature);
  assert.deepEqual(at(3), ["wallet"]);
  assert.deepEqual(at(4), ["wallet", "bank"]);
  assert.deepEqual(at(15), ["wallet", "bank", "housing", "community_fund"]);
  assert.ok(dueUnlocks(fresh({ day: 15 }), BASE).every((d) => d.byFloor));
  assert.ok(!at(42).includes("voyage_log"));
  assert.ok(at(43).includes("voyage_log"), "마지막 주 월요일");
  assert.ok(!at(47).some((f) => f === "my_room" || f === "badges" || f === "job_board"));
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

test("조건을 채웠는데 선생님이 닫은 기능은 다음 기능으로 안내하지 않는다", () => {
  const menu = menuFor(new Set(["wallet", "bank"]), fresh({ basicTasksConfirmed: 4, firstSalaryReceived: true, badgesEarned: 2, day: 14 }));
  assert.ok(!menu.some((m) => m.feature === "badges" || m.feature === "job_board"));
});

test("저축·출금 검사", () => {
  assert.equal(checkSaving(300, 800).ok, true);
  assert.equal(checkSaving(350, 800).ok, false);
  assert.equal(checkSaving(900, 800).ok, false);
  assert.equal(checkWithdrawal(200, 100).ok, false);
});

test("금요일 정산: 주급·주거비(2주차부터)·이자, 현금이 모자라면 저축에서, 그래도 모자라면 받지 않고 표시", () => {
  assert.deepEqual(settleWeek({ week: 1, cash: 100, savings: 1000, tasksConfirmedThisWeek: 2, rent: 300 }),
    { salary: 0, rent: 0, rentFromSavings: 0, interest: 0, cashAfter: 100, savingsAfter: 1000, flags: [] }, "1주차는 인턴 주간: 주급도 이자도 없음");
  assert.deepEqual(settleWeek({ week: 1, cash: 0, savings: 0, tasksConfirmedThisWeek: 0, rent: 0 }).flags, [], "인턴 주간엔 업무 없음 표시도 없음");
  assert.deepEqual(settleWeek({ week: 2, cash: 100, savings: 1000, tasksConfirmedThisWeek: 2, rent: 300 }),
    { salary: 1000, rent: 300, rentFromSavings: 0, interest: 50, cashAfter: 800, savingsAfter: 1050, flags: [] });
  assert.deepEqual(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 0, rent: 300 }).flags, ["no_task", "rent_shortage"]);
  assert.equal(settleWeek({ week: 2, cash: 0, savings: 0, tasksConfirmedThisWeek: 1, rent: 300 }).cashAfter, 700);
  assert.deepEqual(settleWeek({ week: 2, cash: 100, savings: 1200, tasksConfirmedThisWeek: 0, rent: 300 }),
    { salary: 0, rent: 300, rentFromSavings: 200, interest: 50, cashAfter: 0, savingsAfter: 1050, flags: ["no_task"] }, "현금을 다 쓰고 모자란 만큼만 저축에서");
  assert.deepEqual(settleWeek({ week: 2, cash: 100, savings: 199, tasksConfirmedThisWeek: 0, rent: 300 }).flags, ["no_task", "rent_shortage"], "합쳐도 모자라면 받지 않음");
});

/** 실제 일정(12/23 시작, 2/5 마침)대로 학생 한 명의 돈을 흉내 낸다. 매일 출석, 공고는 3주차부터 매주 1개(400꿈)일 때와 없을 때, 주급날마다 현금 중 일정 비율 저축. */
const SCHOOL_DAYS_BY_WEEK = [2, 4, 5, 5, 5, 5, 4];
function simulate(saveRatio: number, posting = 0, goal: number = ECONOMY.myRoomSavingGoal): number | null {
  let cash = 0; let savings = 0; // 첫 월급 없음, 1주차는 인턴(출석 꿈만)
  const save = () => { const amount = Math.floor((cash * saveRatio) / 100) * 100; cash -= amount; savings += amount; };
  save();
  for (let week = 1; week <= SCHOOL_DAYS_BY_WEEK.length; week += 1) {
    cash += ECONOMY.attendanceReward * SCHOOL_DAYS_BY_WEEK[week - 1];
    if (week >= 3) cash += posting;
    const r = settleWeek({ week, cash, savings, tasksConfirmedThisWeek: 2, rent: ECONOMY.weeklyRent });
    cash = r.cashAfter; savings = r.savingsAfter;
    save();
    if (savings >= goal) return week;
  }
  return null;
}

test("경제 균형(1주차 인턴, 7주): 마이룸 목표(1,000꿈)는 꾸준히 저축하면 3주차, 조금씩이면 4주차, 큰 꿈 저금통(2,000꿈)은 4~6주차에 닿는다", () => {
  assert.deepEqual([0.8, 0.5, 0.3, 0.1].map((ratio) => simulate(ratio)), [3, 3, 4, 7]);
  const big = (ratio: number, posting = 0) => simulate(ratio, posting, ECONOMY.bigSavingGoal);
  assert.deepEqual([0.8, 0.5, 0.3].map((ratio) => big(ratio)), [4, 5, 6]);
  assert.equal(big(0.5, 400), 4, "공고 보수를 받으면 한 주 빨라짐");
  assert.equal(big(0.1), null, "거의 저축하지 않으면 끝날 때까지 닿지 않음(개인차 허용)");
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
