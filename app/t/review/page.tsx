import { requireTeacher } from "@/lib/server/session.ts";
import { pendingSubmissions } from "@/lib/server/services/teacher.ts";
import { PROOF_MODE_LABEL } from "@/lib/server/db/catalog.ts";
import { reviewAction } from "../../actions.ts";
import { ActionForm } from "../../_components/action-form.tsx";

export default async function ReviewPage() {
  const { db, teacher } = await requireTeacher();
  const items = await pendingSubmissions(db, teacher.classId);
  return (
    <section className="card">
      <div className="card-title">
        <div><span className="eyebrow">기본직업 업무</span><h1 style={{ fontSize: 22 }}>확인 기다리는 업무 {items.length}건</h1>
          <p className="muted">확인하면 진행도와 역량이 쌓이고, 학생의 첫 확인이면 첫 월급이 바로 들어가요.</p></div>
      </div>
      {items.length ? (
        <ActionForm action={reviewAction}>
          {items.map((item) => (
            <div key={item.id} className="review-item">
              <input type="checkbox" name="submissionId" value={item.id} defaultChecked aria-label={`${item.studentName} ${item.title} 고르기`} />
              <div>
                <strong>{item.studentNumber}. {item.studentName} · {item.title}</strong> <span className="pill pill--gray">D{item.day}</span>
                <p>{item.summary}</p>
                <p className="muted">{PROOF_MODE_LABEL[item.proofMode]}{item.evidenceUrl ? <> · <a href={item.evidenceUrl} target="_blank" rel="noopener noreferrer">결과물 열기</a></> : null}</p>
              </div>
            </div>
          ))}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn" name="decision" value="confirm">고른 업무 확인하기</button>
            <input className="input" name="feedback" placeholder="돌려보낼 때 한마디 (예: 사진을 붙여 주세요)" style={{ maxWidth: 360 }} />
            <button className="btn btn--danger" name="decision" value="return">고른 업무 돌려보내기</button>
          </div>
        </ActionForm>
      ) : <p className="muted">모두 확인했어요. 👏</p>}
    </section>
  );
}
