import { requireTeacher } from "@/lib/server/session.ts";
import { koreanDate, addDays } from "@/lib/odyssey/calendar.ts";
import { setClassNameAction, setStartDateAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";

export default async function SettingsPage() {
  const { teacher } = await requireTeacher();
  return (
    <div className="grid-2">
      <section className="card stack">
        <div><span className="eyebrow">항해 기간</span><h2 style={{ fontSize: 19 }}>시작일(월요일)</h2>
          <p className="muted">{teacher.startDate ? `${koreanDate(teacher.startDate)} ~ ${koreanDate(addDays(teacher.startDate, 39))} (40일)` : "아직 정하지 않았어요."}</p></div>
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
  );
}
