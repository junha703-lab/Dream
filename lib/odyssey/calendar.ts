// 40일 항해 달력. 날짜는 모두 한국 학교 날짜("YYYY-MM-DD") 문자열로 다룬다.
import { PROGRAM_DAYS, PROGRAM_WEEKS, SCHOOL_UTC_OFFSET_HOURS } from "./config.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

export function schoolDate(now: Date = new Date()): string {
  return new Date(now.getTime() + SCHOOL_UTC_OFFSET_HOURS * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function toUtc(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`날짜 형식이 아니에요: ${date}`);
  return Date.parse(`${date}T00:00:00Z`);
}

export function addDays(date: string, days: number): string {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0=일 … 6=토 */
export function weekday(date: string): number {
  return new Date(toUtc(date)).getUTCDay();
}

export function isMonday(date: string): boolean {
  return weekday(date) === 1;
}

export function isWeekend(date: string): boolean {
  const d = weekday(date);
  return d === 0 || d === 6;
}

/** 시작일이 1일째. 시작 전이면 0 이하, 끝난 뒤면 40 초과. */
export function programDay(startDate: string, today: string): number {
  return Math.round((toUtc(today) - toUtc(startDate)) / DAY_MS) + 1;
}

export function weekOfDay(day: number): number {
  return Math.min(PROGRAM_WEEKS, Math.max(1, Math.ceil(day / 7)));
}

export type VoyagePhase = "before" | "sailing" | "finished";

export type VoyageDay = {
  date: string;
  /** 1~40으로 자른 날 (시작 전 0, 끝난 뒤 40) */
  day: number;
  rawDay: number;
  week: number;
  phase: VoyagePhase;
  weekend: boolean;
  payday: boolean;
  daysLeft: number;
};

export function voyageDay(startDate: string | null, today: string): VoyageDay {
  if (!startDate) {
    return { date: today, day: 0, rawDay: 0, week: 1, phase: "before", weekend: isWeekend(today), payday: false, daysLeft: PROGRAM_DAYS };
  }
  const rawDay = programDay(startDate, today);
  const phase: VoyagePhase = rawDay < 1 ? "before" : rawDay > PROGRAM_DAYS ? "finished" : "sailing";
  const day = Math.min(PROGRAM_DAYS, Math.max(0, rawDay));
  return {
    date: today,
    day,
    rawDay,
    week: weekOfDay(Math.max(1, day)),
    phase,
    weekend: isWeekend(today),
    payday: phase === "sailing" && weekday(today) === 5,
    daysLeft: Math.max(0, PROGRAM_DAYS - Math.max(0, rawDay)),
  };
}

/** 그 주차의 첫날(월)과 금요일(정산일) 날짜 */
export function weekDates(startDate: string, week: number): { monday: string; friday: string; sunday: string } {
  const monday = addDays(startDate, (week - 1) * 7);
  return { monday, friday: addDays(monday, 4), sunday: addDays(monday, 6) };
}

export function voyageLabel(v: VoyageDay): string {
  if (v.phase === "before") return v.rawDay <= 0 && v.rawDay > -60 ? `출항까지 ${1 - v.rawDay}일` : "출항 준비 중";
  if (v.phase === "finished") return "항해 완료";
  return `${v.week}주차 · D${v.day}`;
}

const KOREAN_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
export function koreanDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일 (${KOREAN_WEEKDAYS[weekday(date)]})`;
}
