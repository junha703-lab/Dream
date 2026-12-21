import { requireTeacher } from "@/lib/server/session.ts";
import { koreanDate, addDays } from "@/lib/odyssey/calendar.ts";
import { classSalaries } from "@/lib/server/services/journey.ts";
import { SALARY } from "@/lib/odyssey/journey.ts";
import { ECONOMY, won, PROGRAM_DAYS, PROGRAM_WEEKS } from "@/lib/odyssey/config.ts";
import { salaryAction, setClassNameAction, setStartDateAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";

export default async function SettingsPage() {
  const { db, teacher } = await requireTeacher();
  const salaries = await classSalaries(db, teacher.classId);
  return (
    <>
    <div className="grid-2">
      <section className="card stack">
        <div><span className="eyebrow">항해 기간</span><h2 style={{ fontSize: 19 }}>시작일(월요일)</h2>
          <p className="muted">{teacher.startDate ? `${koreanDate(teacher.startDate)} ~ ${koreanDate(addDays(teacher.startDate, PROGRAM_DAYS - 1))} (${PROGRAM_WEEKS}주, ${PROGRAM_DAYS}일)` : "아직 정하지 않았어요."}</p></div>
        <ActionForm action={setStartDateAction} inline>
          <input className="input" type="date" name="startDate" defaultValue={teacher.startDate ?? ""} style={{ width: 200 }} />
          <button className="btn">저장</button>
        </ActionForm>
        <p className="muted">시작일을 바꾸면 D-day와 &ldquo;늦어도 이 날까지&rdquo; 해금 날짜가 함께 바뀌어요. 이미 열린 기능은 그대로예요.</p>
      </section>
      <section className="card stack">
        <div><span className="eyebrow">학급</span><h2 style={{ fontSize: 19 }}>학급 이름</h2><p className="muted">학급코드 {teacher.classCode}는 학생 로그인에 쓰여요.</p></div>
        <ActionForm action={setClassNameAction} inline>
          <input className="input" name="name" defaultValue={teacher.className} style={{ width: 220 }} />
          <button className="btn">저장</button>
        </ActionForm>
      </section>
    </div>
    <section className="card stack">
      <div><span className="eyebrow">직업별 주급</span><h2 style={{ fontSize: 19 }}>주급날 정산 때 나가는 돈</h2>
        <p className="muted">기본은 {won(ECONOMY.weeklySalary)}이에요. {won(SALARY.min)}~{won(SALARY.max)} 사이에서 바꿀 수 있고, 저장한 뒤 하는 정산부터 적용돼요.</p></div>
      <ActionForm action={salaryAction} className="stack">
        <div className="salary-grid">{salaries.map((j) => (
          <label key={j.code} className="field"><span>{j.icon} {j.title}</span><input className="input" type="number" name={`salary:${j.code}`} min={SALARY.min} max={SALARY.max} step={SALARY.unit} required defaultValue={j.salary} /></label>
        ))}</div>
        <div><button className="btn">주급 저장</button></div>
      </ActionForm>
    </section>
    </>
  );
}
