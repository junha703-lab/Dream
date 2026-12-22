"use client";
import { useActionState } from "react";
import { resetTeacherPinAction, type FormState } from "../../actions.ts";

type Account = { id: string; name: string; classCode: string; className: string };

export function PinResetForm({ accounts }: { accounts: Account[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetTeacherPinAction, {});
  if (state.ok) {
    return (
      <div className="stack">
        <p className="notice notice--info" role="status">{state.message} 이제 실제 사이트에서 새 PIN으로 로그인하세요. 다른 기기에 열려 있던 선생님 화면은 로그아웃돼요.</p>
      </div>
    );
  }
  return (
    <form action={action} className="stack">
      {accounts.length === 1 ? (
        <>
          <input type="hidden" name="teacherId" value={accounts[0].id} />
          <p className="notice notice--info">학급코드 <b>{accounts[0].classCode}</b> · {accounts[0].className}<br />선생님 이름 <b>{accounts[0].name}</b></p>
        </>
      ) : (
        <label className="field"><span>선생님 계정</span>
          <select className="input" name="teacherId" required defaultValue="">
            <option value="" disabled>골라 주세요</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.classCode} {a.className} · {a.name}</option>)}
          </select>
        </label>
      )}
      <label className="field"><span>새 PIN (숫자 4~8자리)</span><input className="input pin-input" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} autoComplete="new-password" required /></label>
      <label className="field"><span>새 PIN 확인</span><input className="input pin-input" name="confirm" type="password" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} autoComplete="new-password" required /></label>
      {state.message ? <p className="notice notice--error" role="alert">{state.message}</p> : null}
      <button className="btn btn--wide" disabled={pending}>{pending ? "바꾸는 중…" : "새 PIN으로 바꾸기"}</button>
      <p className="muted">학생 기록은 그대로 남아요. 새 PIN도 나중에 화면에서 다시 볼 수 없어요.</p>
    </form>
  );
}
