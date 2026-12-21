import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { classReflections, classReport } from "@/lib/server/services/journey.ts";
import { stageName } from "@/lib/odyssey/unlocks.ts";
import { weeklyQuestion } from "@/lib/odyssey/journey.ts";
import { FEATURES, FEATURE_INFO, PROGRAM_WEEKS } from "@/lib/odyssey/config.ts";
import { Icon } from "../../_components/icon.tsx";

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { db, teacher, voyage } = await requireTeacher();
  const asked = Number((await searchParams).week);
  const week = Number.isInteger(asked) && asked >= 1 && asked <= PROGRAM_WEEKS ? asked : voyage.week;
  const [report, thoughts] = await Promise.all([classReport(db, teacher.classId, voyage), classReflections(db, teacher.classId, week)]);
  const care = report.rows.filter((r) => r.care.length);
  return (
    <>
      <section className="card stack">
        <div className="card-title" style={{ marginBottom: 0 }}><div><span className="eyebrow"><Icon name="chart" size={16} /> 진행 리포트</span><h1 style={{ fontSize: 22 }}>우리 반은 지금 어디쯤일까요?</h1>
          <p className="muted">순위가 아니라 번호 순서예요. 아직 해 보지 못한 경험이 있는 학생을 먼저 살펴보세요.</p></div>
          <Link className="btn btn--ghost btn--small" href="/t/report/cards">수료 카드 보기·인쇄</Link></div>
        {care.length ? (
          <div className="stack" style={{ gap: 8 }}><strong>먼저 살펴볼 학생 {care.length}명</strong>
            {care.map((r) => <div key={r.id} className="submission"><Link href={`/t/students/${r.id}`}>{r.number}. {r.name}</Link><span className="row">{r.care.map((c) => <span key={c} className="pill pill--coral">{c}</span>)}</span></div>)}
          </div>
        ) : <p className="notice notice--ok">지금 따로 살펴볼 학생은 없어요.</p>}
        <div className="stack" style={{ gap: 8 }}><strong>기능이 열린 학생 수</strong><p className="muted">날짜로 열리는 기능은 학생이 그날 이후 접속하면 열려요.</p>
          <div className="row">{FEATURES.map((f) => <span key={f} className={`pill ${report.open[f] ? "" : "pill--gray"}`}>{FEATURE_INFO[f].icon} {FEATURE_INFO[f].label} {report.open[f] ?? 0}/{report.rows.length}</span>)}</div>
        </div>
      </section>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">학생별 경험</span><h2>{report.rows.length}명</h2></div></div>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>학생</th><th>직업</th><th>성장단계</th><th>이번 주 업무</th><th>업무</th><th>공고</th><th>저축</th><th>배지</th><th>기부</th><th>생각</th></tr></thead>
          <tbody>{report.rows.map((r) => (
            <tr key={r.id}><td><Link href={`/t/students/${r.id}`}>{r.number}. {r.name}</Link></td><td>{r.jobTitle ?? "—"}</td><td><span className="pill">{r.stage}. {stageName(r.stage)}</span></td>
              <td>{r.tasksThisWeek}번</td><td>{r.tasks}번</td><td>{r.postings}번</td><td>{r.saved ? "경험함" : "아직"}</td><td>{r.badges}개</td><td>{r.donations}번</td><td>{r.thoughts}번</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="card stack">
        <div><span className="eyebrow">이번 주 생각</span><h2 style={{ fontSize: 19 }}>{week}주차 · {weeklyQuestion(week)}</h2><p className="muted">학생 본인과 선생님만 볼 수 있어요. 6주차 문장은 수료 카드에도 들어가요.</p></div>
        <nav className="row" aria-label="주차 고르기">{Array.from({ length: PROGRAM_WEEKS }, (_, i) => i + 1).map((n) => <Link key={n} href={`/t/report?week=${n}`} scroll={false} className={`btn btn--small ${n === week ? "" : "btn--ghost"}`} aria-current={n === week ? "page" : undefined}>{n}주차</Link>)}</nav>
        {thoughts.length ? thoughts.map((t) => <div key={t.id} className="thought"><small className="muted">{t.number}. {t.name}</small><p>{t.body}</p></div>) : <p className="muted">이 주에 쓴 생각이 아직 없어요.</p>}
      </section>
    </>
  );
}
