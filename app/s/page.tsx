import { schoolNow, studentGate } from "@/lib/server/session.ts";
import { pageAttendedDates, pageHasGames, pageHeroSheet } from "@/lib/server/page-data.ts";
import { attendanceToday } from "@/lib/server/services/attendance.ts";
import { weekPath } from "@/lib/odyssey/streak.ts";
import { WeekPath } from "../_components/week-path.tsx";
import { DAILY } from "@/lib/odyssey/tasks.ts";
import { todayGameSteps } from "@/lib/server/services/game.ts";
import { passedToMe } from "@/lib/server/services/tasks.ts";
import { classmates, jobChangeState, mySubmissions, tasksForJob } from "@/lib/server/services/student.ts";
import { growthStage, XP_RULE } from "@/lib/odyssey/hero.ts";
import { menuFor } from "@/lib/odyssey/unlocks.ts";
import { seatMap } from "@/lib/server/services/life.ts";
import { addDays, dayLabel, koreanDate, weekday, weekOfDay } from "@/lib/odyssey/calendar.ts";
import { ECONOMY, FEATURE_INFO, JOB_CHANGE_WEEK, PROGRAM_WEEKS, won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { HeroSheet } from "../_components/hero-sheet.tsx";
import { ActionForm } from "../_components/action-form.tsx";
import { checkInAction, friendReviewAction, reflectionAction } from "../actions.ts";
import { myReflections, peerQueue } from "@/lib/server/services/journey.ts";
import { REFLECTION, weeklyQuestion } from "@/lib/odyssey/journey.ts";
import { PhotoThumb } from "../_components/photo-thumb.tsx";
import { TaskBoard } from "../_components/task-board.tsx";
import { Icon } from "../_components/icon.tsx";

const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "확인 기다림", tone: "pill--sun" }, confirmed: { label: "확인 완료", tone: "pill--leaf" }, returned: { label: "다시 해 보기", tone: "pill--coral" },
};

export default async function TodayPage() {
  const { db, student, voyage, open, progress } = await studentGate();
  const stage = student.stageOverride ?? growthStage(progress);
  // 서로 기다릴 필요가 없는 조회는 한꺼번에 보낸다
  const tasksNow = tasksForJob(db, student.jobCode, student.classId);
  const [tasks, passed, subs, mates, requests, reflections, hero, seatInfo, attend, attended, gameDone, jobChange] = await Promise.all([
    tasksNow, tasksNow.then((list) => passedToMe(db, student, list.map((t) => t.key), voyage)), mySubmissions(db, student.id, 30), classmates(db, student.id, student.classId), peerQueue(db, student.id), myReflections(db, student.id),
    pageHeroSheet(db, student.id, stage, progress), open.has("housing") ? seatMap(db, student.id, student.classId) : null,
    attendanceToday(db, student.id, student.classId, schoolNow()), pageAttendedDates(db, student.id), pageHasGames(db, student.classId).then(async (has) => (has ? Object.values(await todayGameSteps(db, student.id, voyage.day)).filter((s) => s === "done").length : null)), jobChangeState(db, student.id, voyage),
  ]);
  const thought = reflections.find((r) => r.week === voyage.week)?.body ?? "";
  // 같은 업무는 하루에 한 번: 오늘 기록한(돌려받지 않은) 업무만 막는다. 어제 것이 확인 전이어도 오늘은 기록할 수 있다
  const todayStatus = new Map(subs.filter((s) => s.day === voyage.day && s.status !== "returned").map((s) => [s.taskKey, s.status === "confirmed" ? "done" as const : "waiting" as const]));
  const todayCount = todayStatus.size;
  const first = tasks.find((t) => t.required);
  const board = tasks.map((t) => {
    const offToday = Boolean(t.weekday && t.weekday !== weekday(voyage.date));
    // 오늘 더 할 수 없는 업무에는 이어받기를 권하지 않는다
    const from = offToday || todayCount >= DAILY.limit ? undefined : passed.find((p) => p.taskKey === t.key);
    return {
      key: t.key, icon: t.icon, title: t.title, description: t.description, proofMode: t.proofMode, required: t.required, pair: t.pair, today: student.tester ? null : todayStatus.get(t.key) ?? null,
      from: from ? { job: from.fromJob, title: from.fromTitle } : null,
      blocked: student.tester ? null : offToday && t.weekday ? { short: `${"일월화수목금토"[t.weekday]}요일에 해요`, long: `이 업무는 ${"일월화수목금토"[t.weekday]}요일에만 해요.` }
        : todayCount >= DAILY.limit ? { short: "오늘은 끝!", long: `오늘 ${DAILY.limit}가지를 모두 기록했어요. 내일 또 만나요!` }
        : first && first.key !== t.key && !todayStatus.has(first.key) ? { short: "기본 업무 다음에", long: `‘${first.title}’를 먼저 기록해 주세요. 매일 하는 기본 업무예요.` } : null,
    };
  });
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const closed =
    voyage.phase === "before" ? "아직 출항 전이에요. 선생님이 항해를 시작하면 업무를 기록할 수 있어요." :
    voyage.phase === "finished" ? "항해가 끝났어요. 수고했어요!" :
    voyage.weekend && !student.tester ? "오늘은 주말 정박일이에요. 업무는 학교에 오는 날 기록해요." : undefined;
  const seat = seatInfo?.mine ?? null;
  const nextGoals = menuFor(open, progress).filter((m) => m.state === "next");
  const roomGoal = ECONOMY.myRoomSavingGoal;
  const glance = [
    open.has("wallet") ? { href: "/s/wallet", icon: "wallet", tone: "sun", label: "쓸 수 있는 현금", value: won(student.cash), hint: `주급 ${won(student.salary)}` } : null,
    open.has("bank") ? { href: "/s/bank", icon: "piggy", tone: "leaf", label: "차곡차곡 저축", value: won(student.savings), hint: open.has("my_room") ? "마이룸이 열렸어요" : `${won(roomGoal)}부터 마이룸이 열려요`, pct: open.has("my_room") ? undefined : Math.min(100, Math.round((student.savings / roomGoal) * 100)) } : null,
    open.has("housing") ? { href: "/s/home", icon: "chair", tone: "coral", label: "내 자리", value: seat?.label ?? "아직 없음", hint: seat ? `한 주 ${won(seat.rent)}` : "자리를 신청해 보세요" } : null,
  ].filter((g): g is NonNullable<typeof g> => Boolean(g));
  const confirmedThisWeek = subs.filter((x) => x.status === "confirmed" && weekOfDay(x.day) === voyage.week).length;
  const attendShown = attend.state === "open" || attend.state === "done";
  const quests = [
    { icon: "🔔", title: "아침 출석하기", cur: attend.state === "done" ? 1 : 0, max: 1, href: "#attend", show: attendShown, reward: `+${won(attend.reward)}` },
    { icon: "✏️", title: "오늘의 업무 하나 하기", cur: Math.min(todayCount, DAILY.goal), max: DAILY.goal, href: "#tasks", show: true, reward: `EXP +${XP_RULE.perActivity}` },
    { icon: "⭐", title: `한 가지 더! 확인받으면 +${DAILY.extraReward}꿈`, cur: todayCount >= DAILY.limit ? 1 : 0, max: 1, href: "#tasks", show: true, reward: `+${DAILY.extraReward}꿈` },
    { icon: "🤝", title: "친구 기록 확인해 주기", cur: 0, max: requests.length, href: "#friends", show: requests.length > 0, reward: "" },
    { icon: "💡", title: "이번 주 생각 남기기", cur: thought ? 1 : 0, max: 1, href: "#thought", show: voyage.phase === "sailing", reward: "" },
    { icon: "🎮", title: "업무 2개·공고 1개 확인받고 게임 열기", cur: gameDone ?? 0, max: 3, href: "/s/game", show: gameDone !== null, reward: "" },
  ].filter((q) => q.show);
  const todayQuests = quests.filter((q) => q.icon !== "💡" && q.icon !== "🎮" && q.icon !== "⭐");
  const todayPct = Math.round((todayQuests.reduce((n, q) => n + q.cur / q.max, 0) / Math.max(1, todayQuests.length)) * 100);
  const weekly = { title: voyage.week >= ECONOMY.salaryStartsWeek ? "업무 확인받기 (주급 조건)" : "업무 확인받기 (인턴 주간)", cur: Math.min(1, confirmedThisWeek), max: 1 };
  const path = voyage.phase === "sailing" ? weekPath(addDays(voyage.date, 1 - voyage.rawDay), voyage.week, voyage.date, attended) : null;
  return (
    <>
      <section className="unit-banner">
        <div>
          <small>{voyage.phase === "sailing" ? `${voyage.week}주차 · ${koreanDate(voyage.date)}` : koreanDate(voyage.date)}</small>
          <h2>{student.jobIcon} {student.jobTitle ?? "탐험대원"} {student.name}의 항해</h2>
          {voyage.phase === "sailing" ? <p>이번 주 질문 · {weeklyQuestion(voyage.week)}</p> : null}
        </div>
        <a href={voyage.phase === "sailing" ? "#thought" : "/s/character"} className="unit-banner-side" aria-label="이번 주 생각 쓰러 가기"><Icon name="book" size={30} stroke={2.4} /></a>
      </section>

      {jobChange === "open" ? (
        <a href="/s/new-job" className="card event-card">
          <span aria-hidden="true">🌅</span>
          <span><small>{JOB_CHANGE_WEEK}주차 이벤트 · 이번 주에만</small><strong>새 직업을 찾을 수 있어요!</strong><em>직업을 바꾸면 ‘새로운 출발’ 배지를 받아요</em></span>
          <b>구경하기</b>
        </a>
      ) : voyage.phase === "sailing" && voyage.week === JOB_CHANGE_WEEK - 1 ? (
        <p className="notice notice--info">🌅 다음 주 월요일에 <b>새 직업 찾기</b>가 열려요. 어떤 일을 더 해 보고 싶은지 미리 생각해 보세요.</p>
      ) : null}

      {closed ? <p className="notice notice--info">{closed}</p> : (
        <div className="home-split">
          {path ? <section className="path-card" aria-label="이번 주 항로"><WeekPath nodes={path} todayPct={todayPct} href="#tasks" /></section> : null}
          <div className="stack">
            <section className="card quest-card">
              <div className="quest-head"><h2>오늘의 퀘스트</h2>{todayPct >= 100 ? <span className="pill pill--leaf">모두 끝!</span> : null}</div>
              {quests.map((q) => (
                <a key={q.title} href={q.href} className={`quest${q.cur >= q.max ? " quest--done" : ""}`}>
                  <span className="quest-icon" aria-hidden="true">{q.icon}</span>
                  <span className="quest-body">
                    <strong>{q.title}</strong>
                    <span className="quest-bar" role="img" aria-label={`${q.cur}/${q.max}`}><i style={{ width: `${(q.cur / q.max) * 100}%` }} /><em>{q.cur} / {q.max}</em></span>
                  </span>
                  <span className="quest-chest" aria-hidden="true">{q.cur >= q.max ? "✅" : "🎁"}</span>
                </a>
              ))}
            </section>
            <section className="card quest-card quest-card--week">
              <div className="quest-head"><h2>{voyage.week}주차 퀘스트</h2><small className="muted">주급날까지</small></div>
              <div className={`quest${weekly.cur >= weekly.max ? " quest--done" : ""}`}>
                <span className="quest-icon" aria-hidden="true">🏅</span>
                <span className="quest-body"><strong>{weekly.title}</strong><span className="quest-bar quest-bar--violet"><i style={{ width: `${(weekly.cur / weekly.max) * 100}%` }} /><em>{weekly.cur} / {weekly.max}</em></span></span>
                <span className="quest-chest" aria-hidden="true">{weekly.cur >= weekly.max ? "✅" : "💰"}</span>
              </div>
            </section>
          </div>
        </div>
      )}

      <HeroSheet sheet={hero} name={student.name} date={koreanDate(voyage.date)} jobTitle={student.jobTitle} jobIcon={student.jobIcon}
        hair={student.avatarHair} background={student.avatarBackground} badge={badge ? { icon: badge.icon, name: badge.name } : null} />

      {attend.state === "open" || attend.state === "done" || attend.state === "cancelled" ? (
        <section id="attend" className={`card attend-card${attend.state === "done" ? " attend-card--done" : ""}`}>
          <span className="attend-icon" aria-hidden="true">{attend.state === "done" ? "✅" : "🔔"}</span>
          <div>
            <strong>{attend.state === "done" ? "오늘 출석했어요" : attend.state === "cancelled" ? "오늘 출석이 취소되었어요" : "아침 출석하기"}</strong>
            <p className="muted">{attend.state === "done" ? `출석 꿈 ${won(attend.reward)}을 받았어요. 내일도 만나요!` : attend.state === "cancelled" ? "선생님께 여쭤 보세요." : `학교에 왔으면 눌러요. 하루 ${won(attend.reward)}, 5일 모두 오면 기본 자리 주거비만큼 모여요.`}</p>
          </div>
          {attend.state === "open" ? (
            <ActionForm action={checkInAction}><button className="btn btn--sun">출석 +{won(attend.reward)}</button></ActionForm>
          ) : null}
        </section>
      ) : null}

      {!open.has("wallet") ? (
        <section className="card first-voyage">
          <div className="card-title"><div><span className="eyebrow"><Icon name="compass" size={16} /> 처음 항해 안내</span><h2>미래탐험대는 이렇게 시작해요</h2><p className="muted">메뉴는 한꺼번에 열리지 않아요. 하나씩 해 볼 때마다 새 항로가 열려요.</p></div></div>
          <ol className="first-steps">
            <li className="done"><b>직업 고르기</b><small>{student.jobTitle}가 되었어요</small></li>
            <li className={todayCount > 0 ? "done" : "now"}><b>오늘 한 일 기록하기</b><small>아래 퀘스트에서 기본업무를 골라 적어요</small></li>
            <li className={todayCount > 0 ? "now" : ""}><b>선생님 확인받기</b><small>확인받으면 지갑이 열려요. 1주차는 인턴이라 주급 없이 출석 꿈만 받고, 2주차부터 주급이 들어와요</small></li>
            <li><b>지갑이 열려요</b><small>그다음 은행, 집·자리… 할 일을 해내면 바로 열려요</small></li>
          </ol>
          <a className="btn btn--ghost btn--small" href="/s/character" style={{ justifySelf: "start" }}>기다리는 동안 내 캐릭터 꾸미기</a>
        </section>
      ) : null}


      {glance.length || nextGoals.length ? (
        <section className="glance-grid" aria-label="한눈에 보기">
          {glance.map((g) => (
            <a key={g.href} href={g.href} className={`glance tone-${g.tone}`}>
              <span className="glance-icon"><Icon name={g.icon} size={20} /></span>
              <small>{g.label}</small>
              <strong>{g.value}</strong>
              {"pct" in g && g.pct !== undefined ? <span className="progress" aria-hidden="true"><i style={{ width: `${g.pct}%` }} /></span> : null}
              <em>{g.hint}</em>
            </a>
          ))}
          {nextGoals.map((m) => {
            const info = FEATURE_INFO[m.feature]; const r = m.requirement!;
            return (
              <a key={m.feature} href={info.path} className="glance glance--next tone-violet">
                <span className="glance-icon"><Icon name="lock" size={20} /></span>
                <small>다음에 열릴 곳</small>
                <strong>{info.label}</strong>
                <span className="progress" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round((r.current / r.target) * 100))}%` }} /></span>
                <em>{`${r.label} ${r.current.toLocaleString()}/${r.target.toLocaleString()}`}</em>
              </a>
            );
          })}
        </section>
      ) : null}

      {requests.length ? (
        <section className="card stack" id="friends">
          <div><span className="eyebrow"><Icon name="users" size={16} /> 친구의 확인 요청</span><h2>함께한 일이 맞는지 확인해 주세요</h2><p className="muted">실제로 함께했고 적은 내용이 맞을 때만 확인해요. 확인한 기록은 선생님도 볼 수 있어요.</p></div>
          {requests.map((r) => (
            <ActionForm key={r.id} action={friendReviewAction} className="task-item stack">
              <input type="hidden" name="submissionId" value={r.id} />
              <div className="record-row">{r.photoId ? <PhotoThumb id={r.photoId} large /> : null}<div><strong>{r.name} · {r.title}</strong><p>{r.summary}</p></div></div>
              <div className="row">
                <button className="btn btn--small" name="decision" value="confirm">맞아요, 확인하기</button>
                <input className="input" name="feedback" maxLength={100} placeholder="다시 할 점 (돌려보낼 때)" aria-label="다시 할 점" style={{ maxWidth: 240 }} />
                <button className="btn btn--ghost btn--small" name="decision" value="return">돌려보내기</button>
              </div>
            </ActionForm>
          ))}
        </section>
      ) : null}

      <div className="grid-2">
        <section className="card" id="tasks">
          <div className="card-title"><div><span className="eyebrow"><Icon name="pencil" size={16} /> {student.jobTitle}의 오늘 업무</span><h2>하나만 골라서 해요</h2><p className="muted">다른 업무를 하나 더 하고 확인받으면 {won(DAILY.extraReward)}을 받아요.</p></div></div>
          <TaskBoard tasks={board} closed={closed} friends={mates} />
        </section>
        <section className="card">
          <div className="card-title"><div><span className="eyebrow"><Icon name="book" size={16} /> 나의 업무 기록</span><h2>최근 기록</h2></div></div>
          {subs.length ? (
            <div className="submission-list">
              {subs.map((s) => (
                <div key={s.id} className={`submission submission--${s.status}`}>
                  {s.photoId ? <PhotoThumb id={s.photoId} /> : null}
                  <div style={{ flex: 1 }}><strong>{s.title}</strong><p className="muted">{dayLabel(s.day)} · {s.summary}</p>{s.feedback ? <p className="feedback">💬 {s.feedback}</p> : null}</div>
                  <span className={`pill ${STATUS[s.status]?.tone ?? ""}`}>{s.status === "pending" && s.friendName ? `${s.friendName} 확인 기다림` : STATUS[s.status]?.label ?? s.status}</span>
                </div>
              ))}
            </div>
          ) : <div className="empty"><span className="empty-icon"><Icon name="inbox" size={30} /></span><p>아직 기록이 없어요.<br />첫 업무를 기록하고 선생님께 확인받으면 지갑이 열려요!</p></div>}
        </section>
      </div>
      {voyage.phase === "sailing" ? (
        <section className="card stack" id="thought">
          <div><span className="eyebrow"><Icon name="bulb" size={16} /> 이번 주 생각 · {voyage.week}주차</span><h2>{weeklyQuestion(voyage.week)}</h2>
            <p className="muted">{voyage.week === PROGRAM_WEEKS ? "이 문장은 수료 카드에 들어가요. 카드는 친구들도 볼 수 있어요." : "나와 선생님만 볼 수 있어요. 이번 주가 끝날 때까지 고칠 수 있어요."}</p></div>
          <ActionForm action={reflectionAction} className="stack">
            <textarea key={voyage.week} className="textarea" name="body" minLength={REFLECTION.min} maxLength={REFLECTION.max} required defaultValue={thought} aria-label="이번 주 생각" placeholder="떠오르는 대로 짧게 적어도 좋아요." />
            <div><button className="btn">{thought ? "고쳐서 저장" : "생각 남기기"}</button></div>
          </ActionForm>
        </section>
      ) : null}
    </>
  );
}
