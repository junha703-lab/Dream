// 연습용 날짜. 내 컴퓨터에서 `next dev`로 띄웠을 때만 쓴다. 배포된 사이트에서는 항상 진짜 오늘이다.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PROJECT_ROOT } from "./db/client.ts";

export const PRACTICE = process.env.NODE_ENV === "development";
const file = () => path.join(PROJECT_ROOT, ".data", "practice-date.txt");
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function practiceDate(): string | null {
  if (!PRACTICE) return null;
  try { const v = readFileSync(file(), "utf8").trim(); return isDate(v) ? v : null; } catch { return null; }
}

export function setPracticeDate(date: string | null): void {
  if (!PRACTICE) return;
  if (!date) { rmSync(file(), { force: true }); return; }
  if (!isDate(date)) return;
  mkdirSync(path.dirname(file()), { recursive: true });
  writeFileSync(file(), date);
}
