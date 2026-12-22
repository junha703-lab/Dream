// 연습용 날짜 막대. 개발 서버에서만 보이고, 배포된 사이트에는 나오지 않는다.
import { PROGRAM_WEEKS } from "../../lib/odyssey/config.ts";
import { addDays, isSchoolDay, voyageLabel, type VoyageDay } from "../../lib/odyssey/calendar.ts";
import { PRACTICE, practiceDate } from "../../lib/server/practice-clock.ts";
import { practiceDateAction, replayLevelUpAction } from "../practice-actions.ts";

function nextSchoolDay(date: string): string {
  let d = addDays(date, 1);
  for (let i = 0; i < 14 && !isSchoolDay(d); i += 1) d = addDays(d, 1);
  return d;
}

export function PracticeBar({ voyage, level }: { voyage: VoyageDay; level?: number }) {
  if (!PRACTICE) return null;
  const start = voyage.rawDay ? addDays(voyage.date, 1 - voyage.rawDay) : null;
  return (
    <form action={practiceDateAction} className="practice-bar" aria-label="연습용 날짜">
      <b>연습 날짜 {voyage.date.slice(5).replace("-", "/")} · {voyageLabel(voyage)}</b>
      <button name="date" value={nextSchoolDay(voyage.date)}>다음 등교일 ▶</button>
      {start ? Array.from({ length: PROGRAM_WEEKS }, (_, i) => i + 1).map((w) => (
        <button key={w} name="date" value={addDays(start, (w - 1) * 7)} aria-pressed={w === voyage.week}>{w}주차</button>
      )) : null}
      {practiceDate() ? <button name="date" value="">진짜 오늘로</button> : null}
      {level && level > 1 ? <button formAction={replayLevelUpAction}>🎉 레벨업 다시 보기</button> : null}
    </form>
  );
}
