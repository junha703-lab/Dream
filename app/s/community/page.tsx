import { requireFeature } from "@/lib/server/session.ts";
import { communityView } from "@/lib/server/services/world.ts";
import { DONATION } from "@/lib/odyssey/world.ts";
import { won } from "@/lib/odyssey/config.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { WordHelp } from "../../_components/word-help.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { GoalProgress } from "../../_components/goal-progress.tsx";
import { donateAction } from "../../actions.ts";
import { Icon } from "../../_components/icon.tsx";

export default async function CommunityPage() {
  const gate = await requireFeature("community_fund");
  if (gate.locked) return <LockedView feature="community_fund" requirement={gate.requirement} />;
  const { db, student } = gate;
  const { goal, myTimes, myAmount } = await communityView(db, student.id, student.classId);
  if (!goal) {
    return (
      <section className="card locked-page">
        <span className="lock-icon" aria-hidden="true">🤝</span>
        <h2 className="page-lead">우리 반 목표를 정하고 있어요</h2>
        <p className="muted">선생님이 함께 이룰 목표를 정하면 여기에 나와요. 어떤 목표가 좋을지 친구들과 이야기해 보세요.</p>
      </section>
    );
  }
  const active = goal.status === "active";
  const left = Math.max(0, goal.minDonations - myTimes);
  return (
    <>
      <WordHelp words={["donation"]} />
      <section className="card stack">
        <div><span className="eyebrow"><Icon name="hands" size={16} /> 공동체기금</span><h2 className="page-lead">{goal.title}</h2><p className="muted">{goal.description}</p></div>
        {active ? (
          <>
            <GoalProgress total={goal.total} target={goal.targetAmount} joined={goal.joined} members={goal.members} minDonations={goal.minDonations} />
            {goal.teacherAmount ? <p>🧑‍🏫 선생님도 <strong className="money">{won(goal.teacherAmount)}</strong> 보탰어요.</p> : null}
            <p className="muted">목표 금액을 모으고, 우리 반 모두가 {goal.minDonations}번 이상 참여하면 이뤄져요. 많이 내는 것보다 함께하는 것이 중요해요.</p>
          </>
        ) : <p className="notice notice--ok">🎉 우리 반이 함께 {won(goal.total)}을 모아 목표를 이뤘어요! 다음 목표가 정해지면 여기에 나와요.</p>}
      </section>
      <section className="card stack">
        <div><span className="eyebrow">나의 참여</span><h2>{myTimes}번 · {won(myAmount)} 보탰어요</h2>
          <p className="muted">내 기록은 나와 선생님만 볼 수 있어요.{active ? (left ? ` ${left}번 더 참여하면 우리 반 목표 횟수를 채워요.` : " 목표 횟수를 채웠어요. 고마워요!") : ""}</p></div>
        {active ? (
          <>
            <p>지금 가진 현금 <strong className="money">{won(student.cash)}</strong></p>
            <ActionForm action={donateAction} className="stack" confirm="우리 반 기금에 보탤까요? 보탠 돈은 돌려받을 수 없어요.">
              <input type="hidden" name="goalId" value={goal.id} />
              <div className="amount-buttons" role="group" aria-label="보탤 금액">
                {DONATION.amounts.map((n) => <button key={n} className="btn" name="amount" value={n} disabled={student.cash < n}>{won(n)} 보태기</button>)}
              </div>
            </ActionForm>
            {student.cash < DONATION.amounts[0] ? <p className="muted">보탤 현금이 아직 없어요. 업무를 하고 주급을 받은 뒤 참여해요.</p> : null}
          </>
        ) : null}
      </section>
    </>
  );
}
