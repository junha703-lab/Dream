import { dayLabel } from "@/lib/odyssey/calendar.ts";
import { requireTeacher } from "@/lib/server/session.ts";
import { pendingSubmissions } from "@/lib/server/services/teacher.ts";
import { PROOF_MODE_LABEL } from "@/lib/server/db/catalog.ts";
import { reviewAction, reviewApplicationAction } from "../../actions.ts";
import { recentFriendReviews } from "@/lib/server/services/journey.ts";
import { pendingApplications } from "@/lib/server/services/life.ts";
import { won } from "@/lib/odyssey/config.ts";
import { PhotoThumb } from "../../_components/photo-thumb.tsx";
import { ActionForm } from "../../_components/action-form.tsx";

export default async function ReviewPage() {
  const { db, teacher } = await requireTeacher();
  const [items, apps, byFriend] = await Promise.all([pendingSubmissions(db, teacher.classId), pendingApplications(db, teacher.classId), recentFriendReviews(db, teacher.classId)]);
  return (
    <>
    <section className="card">
      <div className="card-title">
        <div><span className="eyebrow">기본직업 업무</span><h1 style={{ fontSize: 22 }}>확인 기다리는 업무 {items.length}건</h1>
          <p className="muted">확인하면 진행도와 역량이 쌓이고, 학생의 첫 확인이면 지갑이 열려요. 주급은 주급날 정산 때 나가요. 친구에게 확인을 부탁한 업무는 골라져 있지 않지만, 선생님이 대신 확인할 수 있어요.</p></div>
      </div>
      {items.length ? (
        <ActionForm action={reviewAction}>
          {items.map((item) => (
            <div key={item.id} className="review-item">
              <input type="checkbox" name="submissionId" value={item.id} defaultChecked={!item.friendName} aria-label={`${item.studentName} ${item.title} 고르기`} />
              <div>
                <strong>{item.studentNumber}. {item.studentName} · {item.title}</strong> <span className="pill pill--gray">{dayLabel(item.day)}</span>{item.friendName ? <> <span className="pill pill--sun">{item.friendName} 학생의 확인 기다림</span></> : null}
                <div className="record-row">{item.photoId ? <PhotoThumb id={item.photoId} large /> : null}<p>{item.summary}</p></div>
                <p className="muted">{PROOF_MODE_LABEL[item.proofMode]}{item.evidenceUrl ? <> · <a href={item.evidenceUrl} target="_blank" rel="noopener noreferrer">결과물 열기</a></> : null}</p>
              </div>
            </div>
          ))}
          <div className="decide-bar">
            <button className="btn" name="decision" value="confirm">고른 업무 확인하기</button>
            <div className="decide-return">
              <input className="input" name="feedback" placeholder="돌려보낼 때 한마디 (예: 사진을 붙여 주세요)" aria-label="돌려보낼 때 한마디" />
              <button className="btn btn--danger" name="decision" value="return">고른 업무 돌려보내기</button>
            </div>
          </div>
        </ActionForm>
      ) : <p className="muted">모두 확인했어요. 👏</p>}
    </section>
    <section className="card">
      <div className="card-title">
        <div><span className="eyebrow">일자리 공고</span><h2>확인 기다리는 공고 업무 {apps.length}건</h2>
          <p className="muted">확인하면 공고 보수가 바로 들어가고 역량이 쌓여요. 공고를 올린 날에 돌려보내면 학생이 다시 제출할 수 있어요. 날이 지난 공고는 돌려보내면 그대로 끝나요.</p></div>
      </div>
      {apps.length ? (
        <ActionForm action={reviewApplicationAction}>
          {apps.map((app) => (
            <div key={app.id} className="review-item">
              <input type="checkbox" name="applicationId" value={app.id} defaultChecked aria-label={`${app.studentName} ${app.title} 고르기`} />
              <div>
                <strong>{app.studentNumber}. {app.studentName} · {app.icon} {app.title}{app.job ? <> <span className="job-tag">{app.job}</span></> : null}</strong> <span className="pill pill--gray">{dayLabel(app.day)}</span> <span className="money">{won(app.reward)}</span>
                <div className="record-row">{app.photoId ? <PhotoThumb id={app.photoId} large /> : null}<p>{app.summary}</p></div>
                {app.evidenceUrl ? <p className="muted"><a href={app.evidenceUrl} target="_blank" rel="noopener noreferrer">결과물 열기</a></p> : null}
              </div>
            </div>
          ))}
          <div className="decide-bar">
            <button className="btn" name="decision" value="confirm">고른 공고 업무 확인하기</button>
            <div className="decide-return">
              <input className="input" name="feedback" placeholder="돌려보낼 때 한마디" aria-label="돌려보낼 때 한마디" />
              <button className="btn btn--danger" name="decision" value="return">고른 업무 돌려보내기</button>
            </div>
          </div>
        </ActionForm>
      ) : <p className="muted">기다리는 공고 업무가 없어요.</p>}
    </section>
    {byFriend.length ? (
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">친구 확인</span><h2>친구가 확인한 최근 업무</h2><p className="muted">친구가 확인하면 바로 완료돼요. 이상한 점이 있으면 두 학생과 이야기해 보세요.</p></div></div>
        <div className="submission-list">{byFriend.map((r) => <div key={r.id} className="submission"><span><strong>{r.number}. {r.name} · {r.title}</strong> · {dayLabel(r.day)} · {r.summary}</span><span className={`pill ${r.status === "confirmed" ? "pill--leaf" : "pill--coral"}`}>{r.friendName} {r.status === "confirmed" ? "확인" : "돌려보냄"}</span></div>)}</div>
      </section>
    ) : null}
    </>
  );
}
