// 인쇄용 수료 카드. 친구와 나눠 봐도 되는 내용만 담는다(금액·순위 없음).
import type { CompletionCard as Card } from "../../lib/server/services/journey.ts";
import { PROGRAM_WEEKS } from "@/lib/odyssey/config.ts";
import { koreanDate } from "../../lib/odyssey/calendar.ts";
import { BADGE_INFO } from "../../lib/odyssey/badges.ts";
import { Avatar } from "./avatar.tsx";

export function CompletionCard({ card }: { card: Card }) {
  const facts = [
    card.tasks ? `기본직업 업무 ${card.tasks}번` : null,
    card.postings ? `일자리 공고 ${card.postings}번` : null,
    card.worlds ? `직업 세계 ${card.worlds}곳 탐험` : null,
    card.donations ? `공동체기금 ${card.donations}번 참여` : null,
  ].filter((x) => x !== null);
  return (
    <article className="diploma">
      <header><span>FUTURE ODYSSEY · 미래탐험대</span><h2>미래탐험대 항해 수료 카드</h2></header>
      <div className="diploma-body">
        <Avatar hair={card.hair} background={card.background} icon={card.jobIcon} size={104} />
        <div>
          <p className="diploma-name"><strong>{card.name}</strong> <small>{card.className}{card.jobTitle ? ` · ${card.jobTitle}` : ""}</small></p>
          <p>{facts.length ? facts.join(" · ") : "미래탐험대와 함께 항해했어요."}</p>
          {card.strengths.length ? <p>자주 쓴 힘: <strong>{card.strengths.join(", ")}</strong></p> : null}
          {card.badges.length ? <p className="diploma-badges">{card.badges.map((key) => <span key={key}>{BADGE_INFO[key].icon} {BADGE_INFO[key].name}</span>)}</p> : null}
        </div>
      </div>
      {card.sentence ? <blockquote>“{card.sentence}”</blockquote> : null}
      <footer><span>{card.startDate && card.endDate ? `${koreanDate(card.startDate)} ~ ${koreanDate(card.endDate)}` : ""}</span><span>위 학생은 {PROGRAM_WEEKS}주 동안 일하고, 모으고, 나누며 자신의 미래를 탐험했습니다.</span></footer>
    </article>
  );
}
