"use client";
import { useActionState, useState } from "react";
import { bankAction, type FormState } from "../../actions.ts";
import { Icon } from "../../_components/icon.tsx";

export function BankForm({ kind, max }: { kind: "save" | "withdraw"; max: number }) {
  const [amount, setAmount] = useState(0);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const result = await bankAction(prev, form);
    if (result.ok) setAmount(0);
    return result;
  }, {});
  const options = [100, 300, 500, 1000, 2000].filter((n) => n <= max);
  const label = kind === "save" ? "저축하기" : "찾기";
  return (
    <form action={action} className="card stack">
      <div><span className="eyebrow">{kind === "save" ? "현금 → 저축" : "저축 → 현금"}</span><h2 className="row" style={{ gap: 8 }}><Icon name={kind === "save" ? "piggy" : "wallet"} size={24} /> {kind === "save" ? "저축하기" : "저축한 돈 찾기"}</h2></div>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="amount" value={amount} />
      {options.length ? (
        <div className="amount-buttons" role="group" aria-label="금액">
          {options.map((n) => <button key={n} type="button" className="btn btn--ghost btn--small" aria-pressed={amount === n} onClick={() => setAmount(n)}>{n.toLocaleString()}꿈</button>)}
          {max >= 100 && !options.includes(Math.floor(max / 100) * 100) ? <button type="button" className="btn btn--ghost btn--small" aria-pressed={amount === Math.floor(max / 100) * 100} onClick={() => setAmount(Math.floor(max / 100) * 100)}>전부 ({(Math.floor(max / 100) * 100).toLocaleString()}꿈)</button> : null}
        </div>
      ) : <p className="muted">{kind === "save" ? "저축할 현금이 아직 없어요." : "찾을 저축이 없어요."}</p>}
      {state.message ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
      <button className={`btn ${kind === "save" ? "" : "btn--ghost"}`} disabled={pending || amount <= 0 || amount > max}>{pending ? "처리하는 중…" : amount ? `${amount.toLocaleString()}꿈 ${label}` : label}</button>
    </form>
  );
}
