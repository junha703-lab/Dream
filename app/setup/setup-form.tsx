"use client";
import { useActionState } from "react";
import { firstSetupAction, type FormState } from "../actions.ts";

export function SetupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(firstSetupAction, {});
  return (
    <form action={action} className="stack">
      <label className="field"><span>학급코드</span><input className="input" name="classCode" defaultValue="603" maxLength={20} required /></label>
      <label className="field"><span>학급 이름</span><input className="input" name="className" defaultValue="6학년 3반" maxLength={30} required /></label>
      <label className="field"><span>선생님 이름</span><input className="input" name="teacherName" defaultValue="담임" maxLength={20} required /></label>
      <label className="field"><span>선생님 PIN (숫자 4~8자리)</span><input className="input pin-input" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} autoComplete="new-password" required /></label>
      <label className="field"><span>PIN 확인</span><input className="input pin-input" name="confirm" type="password" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} autoComplete="new-password" required /></label>
      {state.message ? <p className="notice notice--error" role="alert">{state.message}</p> : null}
      <button className="btn btn--wide" disabled={pending}>{pending ? "만드는 중…" : "학급 만들기"}</button>
      <p className="notice notice--info">로그인할 때 이 학급코드, 선생님 이름, PIN을 써요. PIN은 나중에 화면에서 다시 볼 수 없어요.</p>
    </form>
  );
}
