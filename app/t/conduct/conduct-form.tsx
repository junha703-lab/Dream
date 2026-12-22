"use client";
// 생활 기록 한 건: 학생·일·단계를 고르면 단계에 맞는 칸만 보인다.
import { useState } from "react";
import { ActionForm } from "../../_components/action-form.tsx";
import { recordConductAction } from "../../actions.ts";
import { TEACHER_SEAT } from "@/lib/odyssey/config.ts";
import { CONDUCT, suggestedStep } from "@/lib/odyssey/conduct.ts";

type Person = { id: string; name: string; number: number; cash: number; thisWeek: number; hasSeat: boolean; inTimeout: boolean };

export function ConductForm({ people, emptySeats }: { people: Person[]; emptySeats: { id: string; label: string; kind: string }[] }) {
  const [studentId, setStudentId] = useState("");
  const [action, setAction] = useState<"note" | "fine" | "seat">("note");
  const who = people.find((p) => p.id === studentId);
  const step = who ? suggestedStep(who.thisWeek) : null;
  // 저장하면 폼이 비워지므로 고른 학생·단계도 처음으로
  return (
    <div onReset={() => { setStudentId(""); setAction("note"); }}>
    <ActionForm action={recordConductAction} className="stack">
      <div className="conduct-fields">
        <label className="field"><span>학생</span>
          <select className="select" name="studentId" value={studentId} onChange={(e) => { setStudentId(e.target.value); const p = people.find((x) => x.id === e.target.value); setAction(p && p.thisWeek >= 1 ? "fine" : "note"); }} required>
            <option value="">학생 고르기</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.number}. {p.name}{p.thisWeek ? ` (이번 주 ${p.thisWeek}번)` : ""}</option>)}
          </select>
        </label>
        <label className="field"><span>어떤 일</span>
          <select className="select" name="behavior" required defaultValue="">
            <option value="" disabled>고르기</option>
            {CONDUCT.behaviors.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
      </div>
      {who ? (
        <p className={`notice ${step === 2 ? "notice--info" : "notice--warn"}`}>
          {step === 2 ? `이번 주 첫 기록이에요. 2단계 회복하기(사과·포스터 만들기 등)를 권해요.` : step === 3 ? `이번 주 ${who.thisWeek + 1}번째예요. 3단계 대가 치르기를 고를 수 있어요.` : `이번 주에 벌써 ${who.thisWeek}번이에요. 학생·보호자와 함께 상의해 보세요(4단계).`}
        </p>
      ) : null}
      <div className="segmented" role="radiogroup" aria-label="무엇을 할까요">
        {([["note", "🌱 회복하기", "기록만"], ["fine", "💸 과태료", "공동체기금으로"], ["seat", "🪑 선생님 옆자리", "다음 주급날까지"]] as const).map(([value, label, hint]) => (
          <label key={value} className={`segment ${action === value ? "is-on" : ""}`}>
            <input type="radio" name="action" value={value} checked={action === value} onChange={() => setAction(value)} />
            <strong>{label}</strong><small>{hint}</small>
          </label>
        ))}
      </div>
      {action === "fine" ? (
        <div className="row">
          {CONDUCT.fineOptions.map((n, i) => (
            <label key={n} className="chip-radio"><input type="radio" name="amount" value={n} defaultChecked={i === 0} /> {n}꿈</label>
          ))}
          {who ? <small className="muted">지금 현금 {who.cash.toLocaleString("ko-KR")}꿈</small> : null}
        </div>
      ) : null}
      {action === "seat" ? (
        who && !who.hasSeat ? <p className="notice notice--error">이 학생은 아직 자리가 없어요.</p>
          : who?.inTimeout ? <p className="notice notice--error">이미 선생님 옆자리에 있어요.</p>
          : emptySeats.length ? (
            <label className="field"><span>옮길 자리</span>
              <select className="select" name="seatId" required defaultValue={emptySeats[0].kind === TEACHER_SEAT.kind ? emptySeats[0].id : ""}>
                <option value="" disabled>자리 고르기</option>
                {emptySeats.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          ) : <p className="notice notice--error">선생님 옆자리가 없거나 이미 차 있어요. 집·자리 화면에서 확인해 주세요.</p>
      ) : null}
      <label className="field"><span>메모 (학생도 자기 지갑 기록에서 봐요)</span>
        <input className="input" name="memo" maxLength={80} placeholder={action === "note" ? "예: 친구에게 사과하고 복도 안전 포스터 만들기" : "예: 쉬는 시간 복도에서 세 번째 뛰기"} />
      </label>
      <button className="btn">기록하기</button>
    </ActionForm>
    </div>
  );
}
