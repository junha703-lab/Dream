import { studentGate } from "@/lib/server/session.ts";
import { attendanceToday } from "@/lib/server/services/attendance.ts";
import { classmates, mySubmissions, tasksForJob } from "@/lib/server/services/student.ts";
import { PROOF_MODE_LABEL } from "@/lib/server/db/catalog.ts";
import { growthStage, menuFor } from "@/lib/odyssey/unlocks.ts";
import { seatMap } from "@/lib/server/services/life.ts";
import { koreanDate } from "@/lib/odyssey/calendar.ts";
import { ECONOMY, FEATURE_INFO, won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { HeroSheet } from "../_components/hero-sheet.tsx";
import { heroSheet } from "@/lib/server/services/hero.ts";
import { ActionForm } from "../_components/action-form.tsx";
import { checkInAction, friendReviewAction, reflectionAction } from "../actions.ts";
import { myReflections, peerQueue } from "@/lib/server/services/journey.ts";
import { REFLECTION, weeklyQuestion } from "@/lib/odyssey/journey.ts";
import { TaskForm } from "../_components/task-form.tsx";
import { Icon } from "../_components/icon.tsx";

const STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: "확인 기다림", tone: "pill--sun" }, confirmed: { label: "확인 완료", tone: "pill--leaf" }, returned: { label: "다시 해 보기", tone: "pill--coral" },
};

export default async function TodayPage() {
  const { db, student, voyage, open, progress } = await studentGate();
  const tasks = await tasksForJob(db, student.jobCode);
  const subs = await mySubmissions(db, student.id, 8);
  const friends = tasks.some((t) => t.proofMode === "peer") ? await classmates(db, student.id, student.classId) : [];
  const requests = await peerQueue(db, student.id);
  const thought = (await myReflections(db, student.id)).find((r) => r.week === voyage.week)?.body ?? "";
  const pendingKeys = new Set(subs.filter((s) => s.status === "pending").map((s) => s.taskKey));
  // 같은 업무는 하루에 한 번: 오늘 기록한(돌려받지 않은) 업무만 막는다. 어제 것이 확인 전이어도 오늘은 기록할 수 있다
  const doneTodayKeys = new Set(subs.filter((s) => s.day === voyage.day && s.status !== "returned").map((s) => s.taskKey));
  const stage = student.stageOverride ?? growthStage(open, progress.donations, progress.badgesEarned);
  const hero = await heroSheet(db, student.id, stage, progress);
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const closed =
    voyage.phase === "before" ? "아직 출항 전이에요. 선생님이 항해를 시작하면 업무를 기록할 수 있어요." :
    voyage.phase === "finished" ? "항해가 끝났어요. 수고했어요!" :
    voyage.weekend ? "오늘은 주말 정박일이에요. 업무는 학교에 오는 날 기록해요." : undefined;
  const seat = open.has("housing") ? (await seatMap(db, student.id, student.classId)).mine : null;
  const nextGoals = menuFor(open, progress).filter((m) => m.state === "next");
  const roomGoal = ECONOMY.myRoomSavingGoal;
  const glance = [
    open.has("wallet") ? { href: "/s/wallet", icon: "wallet", tone: "sun", label: "쓸 수 있는 현금", value: won(student.cash), hint: `주급 ${won(student.salary)}` } : null,
    open.has("bank") ? { href: "/s/bank", icon: "piggy", tone: "leaf", label: "차곡차곡 저축", value: won(student.savings), hint: open.has("my_room") ? "마이룸이 열렸어요" : `${won(roomGoal)}부터 마이룸이 열려요`, pct: open.has("my_room") ? undefined : Math.min(100, Math.round((student.savings / roomGoal) * 100)) } : null,
    open.has("housing") ? { href: "/s/home", icon: "chair", tone: "coral", label: "내 자리", value: seat?.label ?? "아직 없음", hint: seat ? `한 주 ${won(seat.rent)}` : "자리를 신청해 보세요" } : null,
  ].filter((g): g is NonNullable<typeof g> => Boolean(g));
  const todayCount = subs.filter((s) => s.day === voyage.day).length;
  const attend = await attendanceToday(db, student.id, student.classId);
  const todo = [
    { done: todayCount > 0, icon: "pencil", title: "기본업무 기록하기", desc: todayCount ? `오늘 ${todayCount}개 기록했어요` : "오늘 한 일을 적고 확인받아요", href: "#tasks", show: true, reward: "EXP" },
    { done: false, icon: "users", title: `친구 확인 요청 ${requests.length}개`, desc: "함께한 일이 맞는지 확인해 주세요", href: "#friends", show: requests.length > 0, reward: "" },
    { done: Boolean(thought), icon: "bulb", title: "이번 주 생각 남기기", desc: thought ? "남겼어요. 고칠 수도 있어요" : "한두 문장이면 충분해요", href: "#thought", show: voyage.phase === "sailing", reward: "" },
    { done: false, icon: "piggy", title: "은행에 저축하기", desc: "번 돈의 일부를 모아 봐요", href: "/s/bank", show: open.has("bank") && student.cash > 0, reward: "이자" },
  ].filter((t) => t.show);
  return (
    <>
      <HeroSheet sheet={hero} name={student.name} date={koreanDate(voyage.date)} jobTitle={student.jobTitle} jobIcon={student.jobIcon}
        hair={student.avatarHair} background={student.avatarBackground} badge={badge ? { icon: badge.icon, name: badge.name } : null} />

      {attend.state === "open" || attend.state === "done" || attend.state === "cancelled" ? (
        <section className={`card attend-card${attend.state === "done" ? " attend-card--done" : ""}`}>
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
            <li><b>지갑이 열려요</b><small>그다음 은행, 집·자리… 차례로 열려요</small></li>
          </ol>
          <a className="btn btn--ghost btn--small" href="/s/character" style={{ justifySelf: "start" }}>기다리는 동안 내 캐릭터 꾸미기</a>
        </section>
      ) : null}

      {closed ? <p className="notice notice--info">{closed}</p> : (
        <section className="card">
          <div className="card-title"><div><span className="eyebrow"><Icon name="target" size={16} /> 오늘의 퀘스트</span><h2>{todo.every((t) => t.done) ? "오늘 퀘스트를 모두 끝냈어요!" : "하나씩 깨 볼까요?"}</h2></div></div>
          <div className="todo-list">
            {todo.map((t) => (
              <a key={t.title} href={t.href} className={`todo${t.done ? " todo--done" : ""}`}>
                <span className="todo-check"><Icon name={t.done ? "check" : t.icon} size={22} stroke={t.done ? 3 : 2} /></span>
                <span className="todo-text"><strong>{t.title}</strong><small>{t.desc}</small></span>
                {t.reward && !t.done ? <span className="quest-reward">{t.reward}</span> : null}
                <span className="todo-go"><Icon name="arrow" size={20} /></span>
              </a>
            ))}
          </div>
        </section>
      )}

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
                <em>{r.waitingForDay ? `다 했어요! D${r.openDay}에 열려요` : `${r.label} ${r.current.toLocaleString()}/${r.target.toLocaleString()}`}</em>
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
              <div><strong>{r.name} · {r.title}</strong><p>{r.summary}</p></div>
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
          <div className="card-title"><div><span className="eyebrow"><Icon name="pencil" size={16} /> {student.jobTitle}의 기본업무</span><h2>오늘 한 일을 골라 기록해요</h2><p className="muted">업무를 누르면 기록 칸이 열려요. 선생님이 확인하면 역량이 쌓여요.</p></div></div>
          <div className="task-list">
            {tasks.map((task, i) => (
              <details key={task.key} className="task-item task-pick" open={i === 0 && !doneTodayKeys.has(task.key) && !closed}>
                <summary>
                  <span className="task-pick-title">{task.title}</span>
                  {doneTodayKeys.has(task.key) ? <span className="pill pill--leaf">오늘 기록함</span> : pendingKeys.has(task.key) ? <span className="pill pill--sun">확인 기다리는 중</span> : <span className="pill pill--gray">{PROOF_MODE_LABEL[task.proofMode] ?? "한 일"}</span>}
                </summary>
                <p className="muted">{task.description}</p>
                <TaskForm taskKey={task.key} proofMode={task.proofMode} disabled={closed ?? (doneTodayKeys.has(task.key) ? "오늘은 이미 기록했어요. 내일 또 기록할 수 있어요." : undefined)} friends={task.proofMode === "peer" ? friends : undefined} />
              </details>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-title"><div><span className="eyebrow"><Icon name="book" size={16} /> 나의 업무 기록</span><h2>최근 기록</h2></div></div>
          {subs.length ? (
            <div className="submission-list">
              {subs.map((s) => (
                <div key={s.id} className={`submission submission--${s.status}`}>
                  <div><strong>{s.title}</strong><p className="muted">D{s.day} · {s.summary}</p>{s.feedback ? <p className="feedback">💬 {s.feedback}</p> : null}</div>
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
            <p className="muted">{voyage.week === 6 ? "이 문장은 수료 카드에 들어가요. 카드는 친구들도 볼 수 있어요." : "나와 선생님만 볼 수 있어요. 이번 주가 끝날 때까지 고칠 수 있어요."}</p></div>
          <ActionForm action={reflectionAction} className="stack">
            <textarea key={voyage.week} className="textarea" name="body" minLength={REFLECTION.min} maxLength={REFLECTION.max} required defaultValue={thought} aria-label="이번 주 생각" placeholder="떠오르는 대로 짧게 적어도 좋아요." />
            <div><button className="btn">{thought ? "고쳐서 저장" : "생각 남기기"}</button></div>
          </ActionForm>
        </section>
      ) : null}
    </>
  );
}
