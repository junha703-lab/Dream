import { requireTeacher } from "@/lib/server/session.ts";
import { currentGoal, goalParticipation, pastGoals } from "@/lib/server/services/world.ts";
import { classCounts } from "@/lib/server/services/teacher.ts";
import { DONATION } from "@/lib/odyssey/world.ts";
import { won } from "@/lib/odyssey/config.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { GoalProgress } from "../../_components/goal-progress.tsx";
import { finishGoalAction, saveGoalAction, teacherFundAction } from "../../actions.ts";
import { Icon } from "../../_components/icon.tsx";

export default async function TeacherCommunityPage() {
  const { db, teacher } = await requireTeacher();
  const goal = await currentGoal(db, teacher.classId);
  const active = goal?.status === "active" ? goal : null;
  const [people, past, counts] = await Promise.all([active ? goalParticipation(db, teacher.classId, active.id) : [], pastGoals(db, teacher.classId), classCounts(db, teacher.classId)]);
  const suggested = Math.max(DONATION.minTarget, counts.students * DONATION.suggestedPerStudent);
  return (
    <>
      <section className="card stack">
        <div><span className="eyebrow"><Icon name="hands" size={16} /> 공동체기금</span><h1 style={{ fontSize: 22 }}>{active ? active.title : "함께 이룰 목표를 정해 주세요"}</h1>
          <p className="muted">{active ? active.description : "학생은 공고 업무 1번과 저축 1번을 경험하면 바로(늦어도 3주차 월요일) 참여할 수 있어요. 목표는 2주차가 끝나기 전에 정해 두면 좋아요."}</p></div>
        {active ? (
          <>
            <GoalProgress total={active.total} target={active.targetAmount} joined={active.joined} members={active.members} minDonations={active.minDonations} />
            <p className="muted">두 막대가 모두 차면 자동으로 달성돼요. 전학이나 긴 결석으로 채우기 어려우면 직접 마무리할 수 있어요.</p>
            <ActionForm action={finishGoalAction} inline confirm={`"${active.title}" 목표를 달성한 것으로 마무리할까요? 되돌릴 수 없고, 학생은 더 보탤 수 없어요.`}>
              <input type="hidden" name="goalId" value={active.id} />
              <button className="btn btn--ghost btn--small">목표 달성으로 마무리</button>
            </ActionForm>
          </>
        ) : null}
      </section>
      {active ? (
        <section className="card stack">
          <div><span className="eyebrow">선생님이 보태기</span><h2 style={{ fontSize: 19 }}>지금까지 {won(active.teacherAmount)} 넣었어요</h2>
            <p className="muted">금액에만 더해지고, 학생 참여 횟수에는 들어가지 않아요. 학생 화면에도 선생님이 보탠 금액이 보여요.</p></div>
          <ActionForm action={teacherFundAction} className="stack">
            <input type="hidden" name="goalId" value={active.id} />
            <label className="field" style={{ maxWidth: 200 }}><span>금액(꿈)</span><input className="input" type="number" name="amount" min={DONATION.targetUnit} max={DONATION.maxTarget} step={DONATION.targetUnit} required defaultValue={500} /></label>
            <div className="row">
              <button className="btn" name="op" value="give">기금에 넣기</button>
              {active.teacherAmount ? <button className="btn btn--ghost" name="op" value="take">잘못 넣은 돈 빼기</button> : null}
            </div>
          </ActionForm>
        </section>
      ) : null}
      <div className="grid-2">
        <section className="card stack">
          <div><span className="eyebrow">{active ? "목표 고치기" : "새 목표"}</span><h2 style={{ fontSize: 19 }}>{active ? "모은 기금은 그대로 이어져요" : "무엇을 함께 해 볼까요?"}</h2></div>
          <ActionForm key={active?.id ?? "new"} action={saveGoalAction} className="stack">
            <label className="field"><span>목표 이름</span><input className="input" name="title" maxLength={40} required defaultValue={active?.title} placeholder="예: 피구놀이 열기" /></label>
            <label className="field"><span>이루면 함께 할 일</span><textarea className="textarea" name="description" maxLength={300} required defaultValue={active?.description} placeholder="예: 목표를 이루면 체육 시간에 다 함께 피구 대회를 열어요." /></label>
            <div className="row">
              <label className="field" style={{ width: 170 }}><span>목표 금액(꿈)</span><input className="input" type="number" name="target" min={DONATION.minTarget} max={DONATION.maxTarget} step={DONATION.targetUnit} required defaultValue={active?.targetAmount ?? suggested} /></label>
              <label className="field" style={{ width: 170 }}><span>학생별 참여 횟수</span><input className="input" type="number" name="minDonations" min={1} max={DONATION.maxMinDonations} required defaultValue={active?.minDonations ?? DONATION.defaultMinDonations} /></label>
            </div>
            <p className="muted">추천 금액은 학생 1명당 {won(DONATION.suggestedPerStudent)}({counts.students}명 기준 {won(suggested)})이에요.</p>
            <button className="btn">{active ? "고친 내용 저장" : "목표 정하기"}</button>
          </ActionForm>
        </section>
        <section className="card stack">
          <div><span className="eyebrow">학생별 참여</span><h2 style={{ fontSize: 19 }}>선생님만 볼 수 있어요</h2></div>
          {active ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>학생</th><th>참여</th><th>보탠 금액</th></tr></thead>
              <tbody>{people.map((p) => <tr key={p.id}><td>{p.number}. {p.name}</td><td><span className={`pill ${p.times >= active.minDonations ? "pill--leaf" : "pill--gray"}`}>{p.times}/{active.minDonations}번</span></td><td>{won(p.amount)}</td></tr>)}</tbody>
            </table></div>
          ) : <p className="muted">목표를 정하면 참여 현황이 나와요.</p>}
          {past.length ? <div className="stack"><span className="eyebrow">함께 이룬 목표</span>{past.map((g) => <p key={g.id}>🎉 {g.title} <span className="muted">목표 {won(g.targetAmount)}</span></p>)}</div> : null}
        </section>
      </div>
    </>
  );
}
