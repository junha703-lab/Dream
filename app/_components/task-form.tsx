"use client";
import { useActionState, useState } from "react";
import { submitTaskAction, type FormState } from "../actions.ts";
import { EvidenceFields } from "./evidence-fields.tsx";

export function TaskForm({ taskKey, proofMode, disabled, friends, pair }: { taskKey: string; proofMode: string; disabled?: string; pair?: boolean; friends?: { id: string; name: string }[] }) {
  // 기록에 성공하면 칸을 새로 그려 비운다
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const result = await submitTaskAction(prev, form);
    if (result.ok) setRound((n) => n + 1);
    return result;
  }, {});
  if (disabled) return <p className="notice notice--info">{disabled}</p>;
  return (
    <form action={action} className="stack">
      <input type="hidden" name="taskKey" value={taskKey} />
      <EvidenceFields key={round} proofMode={proofMode} />
      {friends ? (
        <label className="field"><span>{pair ? "누구와 둘이 했나요?" : "누가 확인해 주나요?"}</span>
          <select className="select" name="friendId" required defaultValue=""><option value="" disabled>함께한 친구를 골라 주세요</option>{friends.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}{pair ? null : <option value="teacher">선생님께 확인받기</option>}</select></label>
      ) : null}
      {state.message ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.ok ? "🎉 " : ""}{state.message}</p> : null}
      <button className="btn" disabled={pending}>{pending ? "기록하는 중…" : "✏️ 업무 기록하기"}</button>
    </form>
  );
}
