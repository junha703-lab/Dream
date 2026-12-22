import { dayLabel } from "@/lib/odyssey/calendar.ts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTeacher } from "@/lib/server/session.ts";
import { roster } from "@/lib/server/services/teacher.ts";
import { jobChoices, mySubmissions } from "@/lib/server/services/student.ts";
import { FEATURES, FEATURE_INFO, won } from "@/lib/odyssey/config.ts";
import { HERO_RANKS } from "@/lib/odyssey/hero.ts";
import { stageName } from "@/lib/odyssey/unlocks.ts";
import { myBadges } from "@/lib/server/services/growth.ts";
import { BADGE_INFO } from "@/lib/odyssey/badges.ts";
import { myReflections } from "@/lib/server/services/journey.ts";
import { weeklyQuestion } from "@/lib/odyssey/journey.ts";
import { deleteStudentAction, studentAdminAction } from "../../../actions.ts";
import { ActionForm } from "../../../_components/action-form.tsx";

export default async function StudentAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, teacher } = await requireTeacher();
  const student = (await roster(db, teacher.classId)).find((r) => r.id === id);
  if (!student) notFound();
  const [jobs, subs, badges, thoughts] = await Promise.all([jobChoices(db, teacher.classId), mySubmissions(db, id, 10), myBadges(db, id), myReflections(db, id)]);
  return (
    <>
      <Link href="/t/accounts" className="muted">← 학생 계정</Link>
      <section className="card">
        <span className="eyebrow">학생 진행 상황</span>
        <h1 style={{ fontSize: 24 }}>{student.number}. {student.name}</h1>
        <p className="muted">{student.jobTitle ?? "직업 고르기 전"} · 기본업무 {student.tasks}회 · 공고 {student.postings}회 · 현금 {won(student.cash)} · 저축 {won(student.savings)}</p>
        <div className="row" style={{ marginTop: 8 }}>{badges.length ? badges.map((b) => <span key={b.key} className="pill">{BADGE_INFO[b.key].icon} {BADGE_INFO[b.key].name}{b.day >= 1 ? ` · ${dayLabel(b.day)}` : ""}</span>) : <span className="muted">받은 배지가 아직 없어요.</span>}</div>
      </section>
      <p className="notice notice--info">자동 규칙이 기본이에요. 아래 기능은 결석·기기 문제 같은 예외 상황에서만 사용하세요.</p>
      <div className="grid-2">
        <section className="card stack">
          <div><span className="eyebrow">기능 해금</span><h2 style={{ fontSize: 18 }}>열기 / 다시 잠그기</h2><p className="muted">다시 잠근 기능은 자동 규칙이 다시 열지 않아요.</p></div>
          <div className="feature-toggles">
            {FEATURES.map((f) => {
              const isOpen = student.open.includes(f);
              return (
                <ActionForm key={f} action={studentAdminAction} inline>
                  <input type="hidden" name="studentId" value={id} /><input type="hidden" name="op" value="feature" /><input type="hidden" name="feature" value={f} /><input type="hidden" name="value" value={isOpen ? "lock" : "open"} />
                  <button className={`btn btn--small ${isOpen ? "" : "btn--ghost"}`} title={isOpen ? "누르면 다시 잠가요" : "누르면 열어요"} aria-label={`${FEATURE_INFO[f].label} ${isOpen ? "열림, 누르면 다시 잠가요" : "잠김, 누르면 열어요"}`}>{isOpen ? "✓" : student.teacherLocked.includes(f) ? "⛔" : "🔒"} {FEATURE_INFO[f].label}</button>
                </ActionForm>
              );
            })}
          </div>
        </section>
        <section className="card stack">
          <div><span className="eyebrow">성장단계</span><h2 style={{ fontSize: 18 }}>지금 {student.stageShown}. {stageName(student.stageShown)}</h2></div>
          <ActionForm action={studentAdminAction} inline>
            <input type="hidden" name="studentId" value={id} /><input type="hidden" name="op" value="stage" />
            <select className="select" name="value" defaultValue={student.stageOverride ?? ""} style={{ width: 220 }}>
              <option value="">자동 ({student.stage}. {stageName(student.stage ?? 1)})</option>
              {HERO_RANKS.map(({ title: name }, i) => <option key={name} value={i + 1}>{i + 1}. {name}</option>)}
            </select>
            <button className="btn btn--small">적용</button>
          </ActionForm>
          <div><span className="eyebrow">기본직업</span></div>
          <ActionForm action={studentAdminAction} inline>
            <input type="hidden" name="studentId" value={id} /><input type="hidden" name="op" value="job" />
            <select className="select" name="value" defaultValue={student.jobCode ?? ""} style={{ width: 220 }}>
              <option value="">직업 고르기 전으로</option>
              {jobs.map((j) => <option key={j.code} value={j.code}>{j.icon} {j.title} ({j.used}/{j.capacity})</option>)}
            </select>
            <button className="btn btn--small">바꾸기</button>
          </ActionForm>
          <div><span className="eyebrow">🧪 테스트 계정</span><p className="muted">{student.tester ? "잠금 없이 모두 열려 있고 돈이 떨어지지 않아요. 우리 반 합계와 자리 섞기에서는 빠져요." : "선생님이 화면을 시험하는 계정에만 켜 주세요."}</p></div>
          <ActionForm action={studentAdminAction} inline confirm={student.tester ? undefined : `${student.name} 계정을 테스트 계정으로 바꿀까요? 모든 잠금이 열리고 현금이 채워져요. 진짜 학생에게는 켜지 마세요.`}>
            <input type="hidden" name="studentId" value={id} /><input type="hidden" name="op" value="tester" /><input type="hidden" name="value" value={student.tester ? "off" : "on"} />
            <button className="btn btn--small btn--ghost">{student.tester ? "테스트 계정 그만 쓰기" : "테스트 계정으로 쓰기"}</button>
          </ActionForm>
          <div><span className="eyebrow">계정</span></div>
          <ActionForm action={studentAdminAction} inline confirm={student.status === "disabled" ? undefined : `${student.name} 학생의 계정 사용을 멈출까요? 로그인 중이던 기기도 로그아웃돼요.`}>
            <input type="hidden" name="studentId" value={id} /><input type="hidden" name="op" value="status" /><input type="hidden" name="value" value={student.status === "disabled" ? "active" : "disabled"} />
            <button className={`btn btn--small ${student.status === "disabled" ? "" : "btn--danger"}`}>{student.status === "disabled" ? "다시 사용하기" : "계정 사용 중지"}</button>
          </ActionForm>
        </section>
      </div>
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">최근 업무 기록</span></div></div>
        {subs.length ? <div className="submission-list">{subs.map((s) => <div key={s.id} className="submission"><span><strong>{s.title}</strong> · {dayLabel(s.day)} · {s.summary}</span><span className="pill pill--gray">{s.status === "confirmed" ? "확인" : s.status === "pending" ? "대기" : "돌려보냄"}</span></div>)}</div> : <p className="muted">아직 기록이 없어요.</p>}
      </section>
      <section className="card stack">
        <div><span className="eyebrow">이번 주 생각</span></div>
        {thoughts.length ? thoughts.map((t) => <div key={t.week} className="thought"><small className="muted">{t.week}주차 · {weeklyQuestion(t.week)}</small><p>{t.body}</p></div>) : <p className="muted">아직 쓴 생각이 없어요.</p>}
      </section>
      <section className="card stack">
        <div><span className="eyebrow">계정 지우기</span><h2 style={{ fontSize: 18 }}>이 계정을 완전히 지우기</h2>
          <p className="muted">시험용이나 잘못 만든 계정에만 써 주세요. 업무 기록, 꿈, 배지, 생각이 모두 사라지고 <b>되돌릴 수 없어요.</b> 전학이나 결석이라면 위의 ‘계정 사용 중지’를 쓰면 기록이 남아요.</p></div>
        <ActionForm action={deleteStudentAction} inline confirm={`${student.number}번 ${student.name} 계정과 모든 기록을 지울까요? 되돌릴 수 없어요.`}>
          <input type="hidden" name="studentId" value={id} />
          <input className="input" name="name" required autoComplete="off" placeholder={`확인: ${student.name}`} aria-label="지울 학생 이름을 똑같이 적기" style={{ width: 220 }} />
          <button className="btn btn--small btn--danger">완전히 지우기</button>
        </ActionForm>
      </section>
    </>
  );
}
