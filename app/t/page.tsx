import Link from "next/link";
import { classAttendance } from "@/lib/server/services/attendance.ts";
import { requireTeacher } from "@/lib/server/session.ts";
import { classCounts, notChangedJob, openFlagGroups, pendingSubmissions, settleableWeeks } from "@/lib/server/services/teacher.ts";
import { dayLabel, koreanDate, weekDates, nextSeatChange } from "@/lib/odyssey/calendar.ts";
import { ECONOMY, JOB_CHANGE_WEEK, PROGRAM_DAYS, PROGRAM_WEEKS, won } from "@/lib/odyssey/config.ts";
import { pendingApplications, pendingSeatRequests } from "@/lib/server/services/life.ts";
import { latestRentWeek, rentBoard } from "@/lib/server/services/bills.ts";
import { flagSummary } from "@/lib/odyssey/flags.ts";
import { cancelAttendanceAction, resolveFlagAction, resolveFlagKindAction, setStartDateAction, settleAction } from "../actions.ts";
import { postingDrafts } from "@/lib/server/services/drafts.ts";
import { ActionForm } from "../_components/action-form.tsx";
import { Icon } from "../_components/icon.tsx";

const WEEK_GUIDE = [
  "인턴 주간(주급 없음, 출석 꿈만) · 입장권 로그인 · PIN · 직업 고르기 · 첫 기본업무 확인 → 지갑 → 기본업무 2번 → 은행",
  "첫 저축 → 집·자리 · 기본업무 3번 → 일자리 공고 · 첫 주급과 주거비 · 늦은 학생도 이번 주에 대부분 함께 열려요",
  "저축 1,000꿈 → 마이룸 · 공고 1번+저축 1번 → 공동체기금(늦어도 월요일)",
  "공동체 목표 모으기 · 공고로 다른 직업 맛보기 · 다음 주 새 직업 찾기 이야기 나누기",
  "월요일에 새 직업 찾기가 열려요(이번 주 동안 한 번씩) · 새 직업 업무 익히기",
  "공동체 목표 마무리 · 두 직업 비교해 보기 · 저축 계획 돌아보기",
  "항해 일지 · 돌아보기 · 공동체 행사 · 수료 카드(마지막 등교일)",
];

/** 주급이 나가는 주차인지(1주차는 인턴 주간) */
const paysSalary = (week: number) => week >= ECONOMY.salaryStartsWeek;

export default async function TeacherToday() {
  const { db, teacher, voyage, today } = await requireTeacher();
  const [counts, pending, flagGroups, weeks, apps, seatReqs] = await Promise.all([
    classCounts(db, teacher.classId), pendingSubmissions(db, teacher.classId), openFlagGroups(db, teacher.classId), settleableWeeks(db, teacher.classId, teacher.startDate, today),
    pendingApplications(db, teacher.classId), pendingSeatRequests(db, teacher.classId),
  ]);
  const notChanged = voyage.phase === "sailing" && voyage.week === JOB_CHANGE_WEEK ? await notChangedJob(db, teacher.classId) : null;
  const flagCount = flagGroups.reduce((n, g) => n + g.items.length, 0);
  const roll = voyage.phase === "sailing" && !voyage.weekend ? await classAttendance(db, teacher.classId, today) : null;
  const draft = await postingDrafts(db, teacher.classId, today);
  const rentWeek = latestRentWeek(teacher.startDate, today);
  const unpaid = rentWeek ? (await rentBoard(db, teacher.classId, rentWeek)).filter((s) => s.state === "due" || s.state === "short").length : 0;
  // 지금 처리하면 좋은 일만 순서대로. 없으면 '모두 끝냈어요'
  const actions = [
    counts.students === 0 ? { href: "/t/accounts", icon: "users", title: "학생 계정 만들기", desc: "명단을 붙여 넣으면 입장권이 만들어져요", tone: "sea" } : null,
    pending.length + apps.length ? { href: "/t/review", icon: "check", title: `업무 확인 ${pending.length + apps.length}건`, desc: "확인하면 진행도·역량이 쌓이고, 공고 보수는 바로 들어가요", tone: "coral" } : null,
    nextSeatChange(teacher.startDate, voyage.date)?.isToday ? { href: "/t/seats", icon: "chair", title: "오늘은 자리 바꾸는 날", desc: "자리 신청을 확인한 뒤 자리를 바꿔요", tone: "sun" } : null,
    draft.schoolDay && draft.readers && !draft.sentToday ? { href: "/t/jobs", icon: "compass", title: "오늘의 공고 확인하기", desc: "뽑아 둔 공고를 보고 학생에게 보내요", tone: "leaf" } : null,
    seatReqs.length ? { href: "/t/seats", icon: "chair", title: `자리 신청 ${seatReqs.length}건`, desc: "확인하면 자리 바꾸는 날에 옮겨요", tone: "sun" } : null,
    weeks.length ? { href: "#settle", icon: "coins", title: "주급날 정산", desc: weeks.some(paysSalary) ? `${weeks.join(", ")}주차 정산을 기다려요` : "1주차 저축 이자를 적립해 주세요", tone: "sun" } : null,
    unpaid ? { href: "/t/rent", icon: "receipt", title: `${rentWeek}주차 주거비 걷기`, desc: `아직 안 낸 학생이 ${unpaid}명 있어요`, tone: "leaf" } : null,
    flagCount ? { href: "#flags", icon: "search", title: `살펴볼 학생 ${flagCount}건`, desc: flagSummary(flagGroups), tone: "violet" } : null,
  ].filter((a): a is NonNullable<typeof a> => Boolean(a));
  return (
    <>
      <section className="card">
        <span className="eyebrow">{koreanDate(today)}</span>
        {voyage.phase === "sailing" ? (
          <>
            <h1 style={{ fontSize: 26 }}>{dayLabel(voyage.day)} <span className="muted">/ 전체 {PROGRAM_WEEKS}주{voyage.weekend ? " · 주말 정박일" : ""}</span></h1>
            <div className="progress" style={{ marginTop: 10 }}><i style={{ width: `${(voyage.day / PROGRAM_DAYS) * 100}%` }} /></div>
            <p className="muted" style={{ marginTop: 10 }}>이번 주 흐름: {WEEK_GUIDE[voyage.week - 1]}</p>
          </>
        ) : voyage.phase === "finished" ? <h1 style={{ fontSize: 26 }}>항해를 마쳤어요 🎉</h1> : (
          <div className="stack">
            <h1 style={{ fontSize: 24 }}>{teacher.startDate ? `${koreanDate(teacher.startDate)}에 출항해요` : "항해 시작일(월요일)을 정해 주세요"}</h1>
            <ActionForm action={setStartDateAction} inline>
              <input className="input" type="date" name="startDate" defaultValue={teacher.startDate ?? ""} required style={{ width: 200 }} />
              <button className="btn">시작일 정하기</button>
            </ActionForm>
            <p className="muted">1주차 월요일을 시작일로 정하면, 그날부터 {PROGRAM_WEEKS}주차 금요일까지({PROGRAM_DAYS}일)가 항해 기간이에요. 첫 주에 늦게 시작해도 월요일로 두면 주차가 맞아요. 학생은 시작일 전에도 로그인·PIN 만들기·직업 고르기를 할 수 있어요.</p>
          </div>
        )}
      </section>

      {notChanged ? (
        <section className="card"><span className="eyebrow">🌅 새 직업 찾기 주간</span>
          <h2>{notChanged.length ? `아직 ${notChanged.length}명이 바꾸지 않았어요` : "모두 새 직업을 찾았어요"}</h2>
          <p className="muted">{notChanged.length ? `${notChanged.join(", ")} · ` : ""}학생이 직접 한 번 바꿀 수 있고, 바꾸지 않으면 지금 직업을 계속해요. 이번 주가 지나면 학생 화면에서는 닫히고 선생님이 바꿔 줄 수 있어요.</p></section>
      ) : null}

      {roll ? (
        <section className="card stack" id="attendance">
          <div className="card-title"><div><span className="eyebrow"><Icon name="check" size={16} /> 오늘 출석</span>
            <h2>{roll.filter((r) => r.present).length} / {roll.length}명 출석</h2>
            <p className="muted">학생이 학교 시간({ECONOMY.attendanceHours.from}~{ECONOMY.attendanceHours.to}시)에 직접 출석하면 {won(ECONOMY.attendanceReward)}을 받아요. 오지 않은 학생이 눌렀다면 취소해 주세요.</p></div></div>
          <div className="attend-roll">
            {roll.map((r) => (
              <div key={r.id} className={`attend-chip${r.present ? " attend-chip--on" : ""}`}>
                <span>{r.number}. {r.name}</span>
                {r.present ? (
                  <ActionForm action={cancelAttendanceAction} inline confirm={`${r.name} 학생의 오늘 출석을 취소하고 ${ECONOMY.attendanceReward}꿈을 되돌릴까요?`}>
                    <input type="hidden" name="studentId" value={r.id} />
                    <button className="btn btn--ghost btn--small" aria-label={`${r.name} 출석 취소`}>취소</button>
                  </ActionForm>
                ) : <small className="muted">{r.cancelled ? "취소함" : "아직"}</small>}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-title"><div><span className="eyebrow"><Icon name="bolt" size={16} /> 지금 할 일</span><h2>{actions.length ? "눌러서 바로 처리해요" : "지금은 처리할 일이 없어요 👏"}</h2></div></div>
        {actions.length ? (
          <div className="todo-list">
            {actions.map((a) => (
              <Link key={a.title} href={a.href} className={`todo tone-${a.tone}`}>
                <span className="todo-check"><Icon name={a.icon} size={22} /></span>
                <span className="todo-text"><strong>{a.title}</strong><small>{a.desc}</small></span>
                <span className="todo-go"><Icon name="arrow" size={20} /></span>
              </Link>
            ))}
          </div>
        ) : <p className="muted">학생들이 업무를 기록하면 여기에 바로 보여요.</p>}
      </section>

      <div className="stat-row">
        <Link className="stat" href="/t/accounts"><span className="stat-icon"><Icon name="users" size={22} /></span><strong>{counts.students}</strong><span>학생 계정</span></Link>
        <Link className={`stat${counts.waitingFirstLogin ? " stat--alert" : ""}`} href="/t/accounts"><span className="stat-icon"><Icon name="ticket" size={22} /></span><strong>{counts.waitingFirstLogin}</strong><span>아직 첫 로그인 전</span></Link>
        <Link className={`stat${counts.noJob ? " stat--alert" : ""}`} href="/t/accounts"><span className="stat-icon"><Icon name="compass" size={22} /></span><strong>{counts.noJob}</strong><span>직업 고르기 전</span></Link>
        <Link className={`stat${pending.length + apps.length ? " stat--alert" : ""}`} href="/t/review"><span className="stat-icon"><Icon name="check" size={22} /></span><strong>{pending.length + apps.length}</strong><span>확인 기다리는 업무</span></Link>
      </div>

      {weeks.length ? (
        <section className="card stack" id="settle">
          <div><span className="eyebrow"><Icon name="coins" size={16} /> 주급날 정산</span><h2 style={{ fontSize: 19 }}>{weeks.some(paysSalary) ? "주급·저축 이자를 정산할 주가 있어요" : "1주차는 저축 이자만 적립돼요"}</h2></div>
          {weeks.some((week) => !paysSalary(week)) ? <p className="muted">1주차는 인턴 주간이라 주급과 주거비가 없어요. 저축한 돈의 {Math.round(ECONOMY.weeklyInterestRate * 100)}%가 이자로 적립돼요.</p> : null}
          {weeks.some(paysSalary) ? <p className="muted">그 주에 기본업무를 1번 이상 확인받은 학생에게 주급이 나가요. 정산 전에 <Link href="/t/review">업무 확인</Link>을 먼저 끝내 주세요. 주거비는 정산에서 나가지 않고 <Link href="/t/rent">주거비 걷기</Link>에서 걷어요.</p> : null}
          {weeks.map((week) => (
            <ActionForm key={week} action={settleAction} inline confirm={paysSalary(week) ? `${week}주차를 정산할까요? 한 번만 할 수 있어요.` : `${week}주차 저축 이자를 적립할까요? 이번에는 주급이 없고, 한 번만 할 수 있어요.`}>
              <input type="hidden" name="week" value={week} />
              <button className="btn btn--sun">{week}주차 {paysSalary(week) ? "정산하기" : "저축 이자 적립하기"} ({koreanDate(weekDates(teacher.startDate!, week).payday)})</button>
            </ActionForm>
          ))}
        </section>
      ) : null}

      <section className="card stack" id="flags">
        <div className="card-title"><div><span className="eyebrow"><Icon name="search" size={16} /> 살펴볼 일</span><h2>학생 상황{flagCount ? ` ${flagCount}건` : ""}</h2></div></div>
        {flagGroups.length ? (
          <>
            <nav className="flag-jump" aria-label="학생 상황 종류">
              {flagGroups.map((g) => <a key={g.kind} href={`#flag-${g.kind}`} className={`flag-chip tone-${g.tone}`}>{g.icon} {g.short} <b>{g.items.length}</b></a>)}
            </nav>
            <div className="flag-groups">
              {flagGroups.map((g) => (
                <section key={g.kind} id={`flag-${g.kind}`} className={`flag-group tone-${g.tone}`}>
                  <header className="flag-group-head">
                    <h3><span aria-hidden="true">{g.icon}</span> {g.title} <span className="flag-count">{g.items.length}건</span></h3>
                    <form action={resolveFlagKindAction}><input type="hidden" name="kind" value={g.kind} /><button className="btn btn--ghost btn--small">모두 확인함</button></form>
                  </header>
                  {g.hint ? <p className="muted flag-hint">{g.hint}</p> : null}
                  {g.weeks.map((w) => (
                    <div key={w.week ?? "none"} className="flag-week">
                      {w.week ? <span className="flag-week-label">{w.week}주차</span> : null}
                      <ul className="flag-people">
                        {w.items.map((item) => (
                          <li key={item.id}>
                            <form action={resolveFlagAction} className="flag-person">
                              <input type="hidden" name="flagId" value={item.id} />
                              <span>{item.studentName ? `${item.studentNumber}. ${item.studentName}` : item.message}</span>
                              <button className="flag-done" aria-label={`${item.studentName ?? g.title} 확인함`} title="확인함">✓</button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </>
        ) : <p className="muted">지금은 확인할 일이 없어요.</p>}
      </section>
    </>
  );
}
