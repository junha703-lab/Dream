"use client";
import { useActionState, useEffect, useRef } from "react";
import { submitTaskAction, type FormState } from "../actions.ts";

export function TaskForm({ taskKey, proofLabel, disabled, friends }: { taskKey: string; proofLabel: string; disabled?: string; friends?: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitTaskAction, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  if (disabled) return <p className="notice notice--info">{disabled}</p>;
  return (
    <form ref={form} action={action} className="stack">
      <input type="hidden" name="taskKey" value={taskKey} />
      <label className="field"><span>무엇을 했나요? ({proofLabel})</span><textarea className="textarea" name="summary" maxLength={300} required placeholder="한 일을 친구에게 설명하듯 적어 주세요." /></label>
      <label className="field"><span>결과물 링크 (있으면)</span><input className="input" name="evidenceUrl" type="url" placeholder="https://" /></label>
      {friends ? (
        <label className="field"><span>누가 확인해 주나요?</span>
          <select className="select" name="friendId" required defaultValue=""><option value="" disabled>함께한 친구를 골라 주세요</option>{friends.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}<option value="teacher">선생님께 확인받기</option></select></label>
      ) : null}
      {state.message ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
      <button className="btn" disabled={pending}>{pending ? "기록하는 중…" : "업무 기록하기"}</button>
    </form>
  );
}
