"use client";
// 결과 메시지를 보여 주는 작은 서버 액션 폼. 확인 문구가 있으면 먼저 묻는다.
import { useActionState, type ReactNode } from "react";
import type { FormState } from "../actions.ts";

export function ActionForm({ action, children, confirm, className, inline }: {
  action: (prev: FormState, form: FormData) => Promise<FormState>; children: ReactNode; confirm?: string; className?: string; inline?: boolean;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={formAction} className={className} style={inline ? { display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" } : undefined}
      onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      <fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0, display: "contents" }}>{children}</fieldset>
      {state.message ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status" style={inline ? { padding: "6px 10px" } : undefined}>{state.message}</p> : null}
    </form>
  );
}
