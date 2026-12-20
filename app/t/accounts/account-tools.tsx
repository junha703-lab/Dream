"use client";
import { useActionState, useMemo, useState } from "react";
import { bulkCreateAction, resetPinAction, type IssueState } from "../../actions.ts";
import { parseRoster } from "@/lib/roster.ts";
import type { IssuedPin } from "@/lib/server/services/teacher.ts";

type Student = { id: string; name: string; number: number; firstLogin: boolean; disabled: boolean };

/** 명단 일괄 생성, PIN 초기화, 임시 PIN 입장권 출력. 임시 PIN은 이 화면에만 잠깐 보인다. */
export function AccountTools({ classCode, students }: { classCode: string; students: Student[] }) {
  const [issued, setIssued] = useState<IssuedPin[]>([]);
  const [text, setText] = useState("");
  const [bulk, bulkAction, bulkPending] = useActionState<IssueState, FormData>(async (prev, form) => {
    const result = await bulkCreateAction(prev, form);
    if (result.issued?.length) { setIssued((cur) => [...result.issued!, ...cur]); setText(""); }
    return result;
  }, {});
  const [reset, resetAction, resetPending] = useActionState<IssueState, FormData>(async (prev, form) => {
    const result = await resetPinAction(prev, form);
    const fresh = result.issued?.[0];
    if (fresh) setIssued((cur) => [fresh, ...cur.filter((x) => x.studentId !== fresh.studentId)]);
    return result;
  }, {});
  const preview = useMemo(() => parseRoster(text), [text]);


  return (
    <>
      {issued.length ? (
        <section className="issued" aria-live="polite">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div><strong>새로 발급한 임시 PIN {issued.length}명</strong><p className="muted">이 화면을 벗어나면 다시 볼 수 없어요. 지금 출력하거나 학생에게 전달해 주세요.</p></div>
            <div className="row"><button className="btn" onClick={() => window.print()}>🖨 입장권 출력</button><button className="btn btn--ghost" onClick={() => setIssued([])}>닫기</button></div>
          </div>
          <div className="ticket-sheet">
            {issued.map((t) => (
              <article className="ticket" key={t.studentId}>
                <header><span>FUTURE ODYSSEY</span><b>입장권</b></header>
                <dl>
                  <div><dt>이름</dt><dd>{t.name}</dd></div>
                  <div><dt>학급코드</dt><dd>{classCode}</dd></div>
                  <div><dt>첫 비밀번호</dt><dd className="ticket-pin">{t.pin}</dd></div>
                </dl>
                <footer>처음 로그인한 후 나만의 PIN으로 변경하세요.</footer>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid-2">
        <form action={bulkAction} className="card stack">
          <div><span className="eyebrow">학생 추가</span><h2 style={{ fontSize: 19 }}>명단으로 한 번에 만들기</h2><p className="muted">한 줄에 한 명씩 <b>번호 이름</b>. 임시 PIN은 자동으로 만들어져요. (최대 40명)</p></div>
          <textarea className="textarea" name="roster" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={"1 김민준\n2 박서윤\n3 이지우"} aria-label="학생 명단" />
          <p className="muted">{preview.rows.length}명 준비{preview.invalid.length ? ` · 읽을 수 없는 줄 ${preview.invalid.length}개` : ""}</p>
          {bulk.message ? <p className={`notice ${bulk.ok ? "notice--ok" : "notice--error"}`}>{bulk.message}{bulk.skipped?.length ? ` 건너뜀: ${bulk.skipped.join(", ")}` : ""}</p> : null}
          <button className="btn" disabled={bulkPending || !preview.rows.length}>{bulkPending ? "만드는 중…" : preview.rows.length ? `${preview.rows.length}명 계정 만들기` : "계정 만들기"}</button>
        </form>
        <form action={resetAction} className="card stack" onSubmit={(e) => { if (!window.confirm("이 학생의 PIN을 초기화할까요? 지금 쓰는 PIN은 더 이상 쓸 수 없어요.")) e.preventDefault(); }}>
          <div><span className="eyebrow">PIN을 잊어버렸을 때</span><h2 style={{ fontSize: 19 }}>PIN 초기화 / 임시 PIN 재발급</h2><p className="muted">새 임시 PIN을 만들고, 학생은 다음 로그인 때 다시 자기 PIN을 정해요. 로그인 중이던 기기도 로그아웃돼요.</p></div>
          <select className="select" name="studentId" required defaultValue="">
            <option value="" disabled>학생 고르기</option>
            {students.filter((s) => !s.disabled).map((s) => <option key={s.id} value={s.id}>{s.number}. {s.name}{s.firstLogin ? " (첫 로그인 전)" : ""}</option>)}
          </select>
          {reset.message ? <p className={`notice ${reset.ok ? "notice--ok" : "notice--error"}`}>{reset.message}</p> : null}
          <button className="btn btn--sun" disabled={resetPending}>{resetPending ? "만드는 중…" : "새 임시 PIN 만들기"}</button>
        </form>
      </div>
    </>
  );
}
