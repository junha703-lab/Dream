// 출석 연속 일수와 이번 주 항로(월~금 칸). 화면용 순수 계산.
import { addDays, isSchoolDay, weekDates } from "./calendar.ts";

/** 오늘(아직 안 했으면 어제)부터 거꾸로, 학교 오는 날을 빠짐없이 출석한 날 수. 주말·공휴일은 건너뛴다 */
export function attendanceStreak(attended: ReadonlySet<string>, today: string, startDate: string | null): number {
  let d = attended.has(today) ? today : addDays(today, -1);
  let n = 0;
  for (let i = 0; i < 400; i += 1) {
    if (startDate && d < startDate) break;
    if (isSchoolDay(d)) {
      if (!attended.has(d)) break;
      n += 1;
    }
    d = addDays(d, -1);
  }
  return n;
}

export type PathNode = { date: string; weekday: string; state: "done" | "today" | "past" | "future" | "holiday"; payday: boolean };

const WEEKDAY = ["월", "화", "수", "목", "금"];

/** 이번 주 월~금. 지난날 출석하지 않은 날은 "past"(혼내지 않는 회색) */
export function weekPath(startDate: string, week: number, today: string, attended: ReadonlySet<string>): PathNode[] {
  const { monday, payday } = weekDates(startDate, week);
  return WEEKDAY.map((weekday, i) => {
    const date = addDays(monday, i);
    const state: PathNode["state"] = !isSchoolDay(date) ? "holiday" : date === today ? (attended.has(date) ? "done" : "today") : date > today ? "future" : attended.has(date) ? "done" : "past";
    return { date, weekday, state: date === today && state === "done" ? "today" : state, payday: date === payday };
  });
}
