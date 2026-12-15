import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { classCounts, openFlags, pendingSubmissions, settleableWeeks } from "@/lib/server/services/teacher.ts";
import { koreanDate, weekDates } from "@/lib/odyssey/calendar.ts";
import { PROGRAM_DAYS } from "@/lib/odyssey/config.ts";
import { resolveFlagAction, setStartDateAction, settleAction } from "../actions.ts";
import { ActionForm } from "../_components/action-form.tsx";

const WEEK_GUIDE = [
  "입장권 로그인 · PIN 만들기 · 직업 고르기 · 첫 기본업무 → 첫 월급, 지갑·은행·첫 저축",
  "주거비 시작 · 기본업무 2회 → 일자리 공고 (D10에는 모두)",
  "공고 업무 · 나의 역량 첫 공개(D17에는 모두) · 배지",
  "저축 목표 달성 학생부터 마이룸 · 공동체기금(D22에는 모두)",
  "공동체 목표 모으기",
  "항해 일지 · 돌아보기 · 공동체 행사",
];

export default async function TeacherToday() {
  const { db, teacher, voyage, today } = await requireTeacher();
  const [counts, pending, flags, weeks] = await Promise.all([
    classCounts(db, teacher.classId), pendingSubmissions(db, teacher.classId), openFlags(db, teacher.classId), settleableWeeks(db, teacher.classId, teacher.startDate, today),
  ]);
  return (
    <>
      <section className="card">
        <span className="eyebrow">{koreanDate(today)}</span>
        {voyage.phase === "sailing" ? (
          <>
            <h1 style={{ fontSize: 26 }}>{voyage.week}주차 · D{voyage.day} <span className="muted">/ {PROGRAM_DAYS}일{voyage.weekend ? " · 주말 정박일" : ""}</span></h1>
            <div className="progress" style={{ marginTop: 10 }}><i style={{ width: `${(voyage.day / PROGRAM_DAYS) * 100}%` }} /></div>
            <p className="muted" style={{ marginTop: 10 }}>이번 주 흐름: {WEEK_GUIDE[voyage.week - 1]}</p>
          </>
        ) : voyage.phase === "finished" ? <h1 style={{ fontSize: 26 }}>40일 항해를 마쳤어요 🎉</h1> : (
          <div className="stack">
            <h1 style={{ fontSize: 24 }}>{teacher.startDate ? `${koreanDate(teacher.startDate)}에 출항해요` : "항해 시작일(월요일)을 정해 주세요"}</h1>
            <ActionForm action={setStartDateAction} inline>
              <input className="input" type="date" name="startDate" defaultValue={teacher.startDate ?? ""} required style={{ width: 200 }} />
              <button className="btn">시작일 정하기</button>
            </ActionForm>
            <p className="muted">시작일부터 40일(6주차 금요일까지)이 항해 기간이에요. 학생은 시작일 전에도 로그인·PIN 만들기·직업 고르기를 할 수 있어요.</p>
          </div>
        )}
      </section>

      <div className="stat-row">
        <Link className="stat" href="/t/accounts"><strong>{counts.students}</strong><span>학생 계정</span></Link>
        <Link className={`stat${counts.waitingFirstLogin ? " stat--alert" : ""}`} href="/t/accounts"><strong>{counts.waitingFirstLogin}</strong><span>아직 첫 로그인 전</span></Link>
        <Link className={`stat${counts.noJob ? " stat--alert" : ""}`} href="/t/accounts"><strong>{counts.noJob}</strong><span>직업 고르기 전</span></Link>
        <Link className={`stat${pending.length ? " stat--alert" : ""}`} href="/t/review"><strong>{pending.length}</strong><span>확인 기다리는 업무</span></Link>
      </div>

      {weeks.length ? (
        <section className="card stack">
          <div><span className="eyebrow">금요일 정산</span><h2 style={{ fontSize: 19 }}>주급·저축 이자를 정산할 주가 있어요</h2></div>
          <p className="muted">그 주에 기본업무를 1번 이상 확인받은 학생에게 주급이 나가요. 정산 전에 <Link href="/t/review">업무 확인</Link>을 먼저 끝내 주세요.</p>
          {weeks.map((week) => (
            <ActionForm key={week} action={settleAction} inline confirm={`${week}주차를 정산할까요? 한 번만 할 수 있어요.`}>
              <input type="hidden" name="week" value={week} />
              <button className="btn btn--sun">{week}주차 정산하기 ({koreanDate(weekDates(teacher.startDate!, week).friday)})</button>
            </ActionForm>
          ))}
        </section>
      ) : null}

      <section className="card">
        <div className="card-title"><div><span className="eyebrow">확인할 일</span><h2>학생 상황</h2></div></div>
        {flags.length ? flags.map((flag) => (
          <div key={flag.id} className="submission" style={{ marginBottom: 8 }}>
            <span>{flag.message}</span>
            <form action={resolveFlagAction}><input type="hidden" name="flagId" value={flag.id} /><button className="btn btn--ghost btn--small">확인함</button></form>
          </div>
        )) : <p className="muted">지금은 확인할 일이 없어요.</p>}
      </section>
    </>
  );
}
