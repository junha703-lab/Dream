// 직업별 업무 통계와 교체. 앱은 알려 주기만 하고, 바꾸는 것은 선생님이 누른다.
import { requireTeacher } from "@/lib/server/session.ts";
import { taskStats } from "@/lib/server/services/tasks.ts";
import { swapTaskAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { Icon } from "../../_components/icon.tsx";

export default async function TeacherTasksPage() {
  const { db, teacher, voyage } = await requireTeacher();
  const jobs = await taskStats(db, teacher.classId, voyage.week);
  const rare = jobs.flatMap((j) => j.using.filter((t) => t.rare).map((t) => ({ job: j, task: t })));
  return (
    <>
      <section className="card stack">
        <div><span className="eyebrow"><Icon name="chart" size={16} /> 직업별 업무</span><h1 style={{ fontSize: 22 }}>{voyage.week}주차에 고른 업무</h1>
          <p className="muted">2주 내리 거의 고르지 않은 업무를 알려 드려요. 바꿔도 지난 기록과 점수는 그대로예요.</p></div>
        {rare.length ? <p className="notice notice--info">🔄 바꿔 볼 만한 업무: {rare.map((r) => `${r.job.title} ‘${r.task.title}’`).join(", ")}</p>
          : <p className="notice notice--ok">지금은 바꿀 업무가 없어요.{voyage.week < 3 ? " 3주차부터 알려 드려요." : ""}</p>}
      </section>
      <div className="grid-2">
        {jobs.map((job) => {
          const most = Math.max(1, ...job.using.map((t) => t.thisWeek));
          return (
            <section key={job.code} className="card">
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}><h2 style={{ fontSize: 19 }}>{job.icon} {job.title}</h2><span className="pill pill--gray">{job.workers}명</span></div>
              {job.using.map((t) => (
                <div key={t.key} className={`task-stat${t.rare ? " task-stat--rare" : ""}`}>
                  <strong>{t.icon} {t.title} {t.required ? <span className="pill">매일 고정</span> : t.weekday ? <span className="pill pill--gray">{"일월화수목금토"[t.weekday]}요일</span> : t.rare ? <span className="pill pill--coral">거의 안 골라요</span> : null}</strong>
                  <span><b>{t.thisWeek}번</b> <small className="muted">지난주 {t.lastWeek}번</small></span>
                  <div className="task-stat-bar" aria-hidden="true" style={{ gridColumn: "1 / -1" }}><i style={{ width: `${(t.thisWeek / most) * 100}%` }} /></div>
                  {!t.required && job.resting.length ? (
                    <details open={t.rare}>
                      <summary>다른 업무로 바꾸기</summary>
                      <ActionForm action={swapTaskAction} className="row">
                        <input type="hidden" name="out" value={t.key} />
                        <select className="select" name="in" required defaultValue="" aria-label={`${t.title} 대신 넣을 업무`} style={{ flex: 1, minWidth: 180 }}>
                          <option value="" disabled>쉬는 후보 고르기</option>
                          {job.resting.map((r) => <option key={r.key} value={r.key}>{r.icon} {r.title}</option>)}
                        </select>
                        <button className="btn btn--small">바꾸기</button>
                      </ActionForm>
                    </details>
                  ) : null}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
