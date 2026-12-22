import { dayLabel } from "@/lib/odyssey/calendar.ts";
import { requireFeature } from "@/lib/server/session.ts";
import { completionCards, myReflections, voyageLog } from "@/lib/server/services/journey.ts";
import { competencyStory, myBadges } from "@/lib/server/services/growth.ts";
import { COMPETENCIES, PROGRAM_DAYS, PROGRAM_WEEKS, won } from "@/lib/odyssey/config.ts";
import { weeklyQuestion } from "@/lib/odyssey/journey.ts";
import { BADGE_INFO } from "@/lib/odyssey/badges.ts";
import { CompletionCard } from "../../_components/completion-card.tsx";
import { LockedView } from "../../_components/locked-view.tsx";
import { PrintButton } from "../../_components/print-button.tsx";
import { Radar } from "../../_components/radar.tsx";
import { Icon } from "../../_components/icon.tsx";

export default async function VoyageLogPage() {
  const gate = await requireFeature("voyage_log");
  if (gate.locked) return <LockedView feature="voyage_log" requirement={gate.requirement} />;
  const { db, student, voyage } = gate;
  const [log, thoughts, badges, story, [card]] = await Promise.all([
    voyageLog(db, student.id), myReflections(db, student.id), myBadges(db, student.id), competencyStory(db, student.id), completionCards(db, student.classId, student.id),
  ]);
  const competencies = COMPETENCIES.map((c) => ({ label: c.name, value: story[c.key]?.total ?? 0, color: c.color }));
  // 마지막 주 주급날(마지막 등교일)이면 다 온 것으로 본다. 2/5처럼 마지막 금요일이 쉬는 날일 수 있다
  const arrived = voyage.day >= PROGRAM_DAYS || (voyage.week === PROGRAM_WEEKS && voyage.payday);
  return (
    <>
      <section className="card stack no-print">
        <div><span className="eyebrow"><Icon name="book" size={16} /> 항해 일지</span><h2 className="page-lead">{student.name}님의 {PROGRAM_WEEKS}주 항해</h2>
          <p className="muted">친구와 비교하지 않고, 처음의 나와 지금의 나를 견주어 보세요.</p></div>
        <div className="stat-row" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
          <div className="stat"><strong>{log.tasks.reduce((n, t) => n + t.times, 0)}번</strong><span>기본직업 업무</span></div>
          <div className="stat"><strong>{log.postings.length}번</strong><span>일자리 공고</span></div>
          <div className="stat"><strong>{won(log.earned)}</strong><span>일해서 번 돈</span></div>
          <div className="stat"><strong>{won(log.bestSavings)}</strong><span>가장 많이 모은 저축</span></div>
        </div>
      </section>
      <div className="grid-2 no-print">
        <section className="card stack">
          <div><span className="eyebrow">내가 해 본 일</span><h2 style={{ fontSize: 19 }}>{student.jobIcon} {student.jobTitle}</h2></div>
          {log.tasks.length ? <ul className="log-list">{log.tasks.map((t) => <li key={t.title}>{t.title} <span className="pill">{t.times}번</span></li>)}</ul> : <p className="muted">확인받은 기본업무가 없어요.</p>}
          {log.postings.length ? <><strong>다른 직업의 일</strong><ul className="log-list">{log.postings.map((p, i) => <li key={i}>{p.icon} {p.title} <span className="muted">{dayLabel(p.day)}</span></li>)}</ul></> : null}
          {log.goals.length ? <><strong>함께 이룬 일</strong><ul className="log-list">{log.goals.map((g) => <li key={g}>🎉 {g}</li>)}</ul></> : null}
        </section>
        <section className="card stack">
          <div><span className="eyebrow">내가 쓴 힘</span><h2 style={{ fontSize: 19 }}>나의 역량과 배지</h2></div>
          {competencies.some((c) => c.value) ? <Radar values={competencies} /> : <p className="muted">아직 쌓인 역량이 없어요.</p>}
          <div className="row">{badges.map((b) => <span key={b.key} className="pill">{BADGE_INFO[b.key].icon} {BADGE_INFO[b.key].name}{b.day >= 1 ? ` · ${dayLabel(b.day)}` : ""}</span>)}</div>
        </section>
      </div>
      <section className="card stack no-print">
        <div><span className="eyebrow">이번 주 생각 모음</span><h2 style={{ fontSize: 19 }}>주마다 남긴 나의 말</h2></div>
        {thoughts.length ? thoughts.map((t) => <div key={t.week} className="thought"><small className="muted">{t.week}주차 · {weeklyQuestion(t.week)}</small><p>{t.body}</p></div>) : <p className="muted">남긴 생각이 없어요. &lsquo;오늘의 항해&rsquo;에서 이번 주 생각을 써 보세요.</p>}
      </section>
      <section className="card stack">
        <div className="no-print"><span className="eyebrow">수료 카드</span><h2 style={{ fontSize: 19 }}>{arrived ? "항해를 마쳤어요! 🎉" : "마지막 등교일에 완성돼요"}</h2>
          <p className="muted">마지막 주 &lsquo;이번 주 생각&rsquo;에 쓴 문장이 카드에 들어가요. 카드는 친구들도 볼 수 있으니, 보여 주고 싶은 말을 적어 주세요.</p></div>
        {card ? <div className="diploma-sheet"><CompletionCard card={card} /></div> : null}
        {arrived ? <div className="no-print"><PrintButton label="수료 카드 인쇄" /></div> : null}
      </section>
    </>
  );
}
