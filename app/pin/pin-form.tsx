"use client";
import { useActionState, useState } from "react";
import { changePinAction, type FormState } from "../actions.ts";

function Dots({ value }: { value: string }) {
  return <div className="pin-dots" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i < value.length ? "on" : ""} />)}</div>;
}

export function PinForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePinAction, {});
  const [pin, setPin] = useState(""); const [confirm, setConfirm] = useState("");
  const clean = (v: string) => v.replace(/\D/g, "").slice(0, 4);
  return (
    <form action={action} className="stack">
      <label className="field"><span>새 PIN</span>
        <input className="input pin-input" name="pin" type="password" inputMode="numeric" maxLength={4} autoComplete="new-password" value={pin} onChange={(e) => setPin(clean(e.target.value))} required />
        <Dots value={pin} />
      </label>
      <label className="field"><span>PIN 확인</span>
        <input className="input pin-input" name="confirm" type="password" inputMode="numeric" maxLength={4} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(clean(e.target.value))} required />
        <Dots value={confirm} />
      </label>
      {confirm.length === 4 && pin !== confirm ? <p className="notice notice--error">두 PIN이 서로 달라요.</p> : null}
      {state.ok === false && state.message ? <p className="notice notice--error" role="alert">{state.message}</p> : null}
      <button className="btn btn--wide" disabled={pending || pin.length !== 4 || pin !== confirm}>{pending ? "저장하는 중…" : "내 비밀번호로 설정하기"}</button>
      <p className="notice notice--info">🔒 친구에게 알려주지 마세요. 잊어버리면 선생님께 말하면 새로 만들 수 있어요.</p>
    </form>
  );
}
