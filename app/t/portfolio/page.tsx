// 직업별 포트폴리오: 아이들이 무엇을 했는지 사진과 글을 한 벽에 모아 본다
import Link from "next/link";
import { dayLabel } from "@/lib/odyssey/calendar.ts";
import { requireTeacher } from "@/lib/server/session.ts";
import { portfolio, POSTING_JOB } from "@/lib/server/services/photos.ts";
import { deletePhotoAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { Avatar } from "../../_components/avatar.tsx";
import { Icon } from "../../_components/icon.tsx";

const PAGE = 60;

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ job?: string; n?: string }> }) {
  const [{ db, teacher }, params] = await Promise.all([requireTeacher(), searchParams]);
  const items = await portfolio(db, teacher.classId);
  const tabs = new Map<string, { title: string; icon: string; n: number }>();
  for (const i of items) {
    const tab = tabs.get(i.job) ?? { title: i.jobTitle, icon: i.job === POSTING_JOB ? "📮" : i.jobIcon, n: 0 };
    tabs.set(i.job, { ...tab, n: tab.n + 1 });
  }
  const list = [...tabs].sort(([x, a], [y, b]) => Number(x === POSTING_JOB) - Number(y === POSTING_JOB) || a.title.localeCompare(b.title, "ko"));
  const job = params.job && tabs.has(params.job) ? params.job : null;
  const shown = job ? items.filter((i) => i.job === job) : items;
  const limit = Math.min(1000, Math.max(PAGE, Number(params.n) || PAGE));
  const tab = (key: string | null, icon: string, title: string, n: number) => (
    <Link key={key ?? "all"} href={key ? `/t/portfolio?job=${key}` : "/t/portfolio"} prefetch={false} className="folio-tab" aria-current={job === key ? "page" : undefined}><span aria-hidden="true">{icon}</span>{title}<b>{n}</b></Link>
  );
  return (
    <section className="folio">
      <header className="folio-head"><h1>{job ? `${tabs.get(job)!.title} 포트폴리오` : "우리 반 포트폴리오"}</h1></header>
      {items.length ? <nav className="folio-tabs" aria-label="직업 고르기">{tab(null, "🗂️", "전체", items.length)}{list.map(([key, t]) => tab(key, t.icon, t.title, t.n))}</nav> : null}
      {shown.length ? (
        <div className="folio-wall">
          {shown.slice(0, limit).map((i) => (
            <article key={i.id} className="folio-card">
              <header>
                <Avatar hair={i.hair} background={i.background} size={44} />
                <div><strong>{i.name}{i.tester ? " 🧪" : ""}</strong><small>{dayLabel(i.day)}{job ? "" : ` · ${i.jobTitle}`}</small></div>
                {i.confirmed ? null : <span className="pill pill--sun">확인 전</span>}
              </header>
              <h2>{i.title}</h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- 로그인한 사람만 보는 사진이라 이미지 최적화 서버를 거치지 않는다 */}
              {i.photoId ? <a href={`/photo/${i.photoId}`} target="_blank" rel="noopener noreferrer"><img src={`/photo/${i.photoId}`} alt={`${i.name}의 ${i.title} 사진`} loading="lazy" /></a> : null}
              <p>{i.summary}</p>
              {i.friendName || i.evidenceUrl || i.photoId ? (
                <footer>
                  {i.friendName ? <span>🤝 {i.friendName}</span> : null}
                  {i.evidenceUrl ? <a href={i.evidenceUrl} target="_blank" rel="noopener noreferrer">링크 열기</a> : null}
                  {i.photoId ? <ActionForm action={deletePhotoAction} inline confirm="이 사진만 지울까요? 글은 남고, 지운 사진은 되돌릴 수 없어요."><input type="hidden" name="photoId" value={i.photoId} /><button className="folio-del">사진 지우기</button></ActionForm> : null}
                </footer>
              ) : null}
            </article>
          ))}
        </div>
      ) : <div className="empty"><span className="empty-icon"><Icon name="photo" size={30} /></span><p>아직 모인 기록이 없어요.<br />아이들이 업무를 기록하면 사진과 글이 여기에 쌓여요.</p></div>}
      {shown.length > limit ? <Link className="btn btn--ghost folio-more" prefetch={false} scroll={false} href={`/t/portfolio?${job ? `job=${job}&` : ""}n=${limit + PAGE}`}>더 보기 ({shown.length - limit})</Link> : null}
    </section>
  );
}
