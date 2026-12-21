// 이번 주 항로: 월~금을 둥근 칸으로 지그재그로 잇는다. 오늘 칸은 오늘 퀘스트만큼 둘레가 찬다. 주급날은 보물상자.
import type { PathNode } from "@/lib/odyssey/streak.ts";

const OFFSET = [0, 58, 0, -58, 0];

export function WeekPath({ nodes, todayPct, href }: { nodes: PathNode[]; todayPct: number; href: string }) {
  return (
    <ol className="week-path" aria-label="이번 주 항로">
      {nodes.map((n, i) => {
        const icon = n.state === "done" ? "✔" : n.state === "today" ? "★" : n.state === "holiday" ? "🏖️" : n.payday ? "🎁" : n.state === "past" ? "·" : "🔒";
        const label = `${n.weekday}요일 ${n.date.slice(5).replace("-", "/")}${n.payday ? " · 주급날" : ""} · ${{ done: "출석했어요", today: "오늘", past: "지난날", future: "다가올 날", holiday: "쉬는 날" }[n.state]}`;
        const node = (
          <span className={`path-node path-node--${n.state}${n.payday ? " path-node--payday" : ""}`}>
            {n.state === "today" ? (
              <svg className="path-ring" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="54" className="path-ring-bg" />
                <circle cx="60" cy="60" r="54" className="path-ring-fg" strokeDasharray={`${(todayPct / 100) * 339.3} 339.3`} />
              </svg>
            ) : null}
            <b aria-hidden="true">{icon}</b>
          </span>
        );
        return (
          <li key={n.date} style={{ transform: `translateX(${OFFSET[i]}px)` }} aria-label={label} aria-current={n.state === "today" ? "date" : undefined}>
            {n.state === "today" ? <a href={href} className="path-link">{node}</a> : node}
            <small>{n.payday ? "주급날" : n.weekday}</small>
          </li>
        );
      })}
    </ol>
  );
}
