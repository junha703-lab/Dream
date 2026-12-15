"use client";
import { useActionState, useState } from "react";
import { josa } from "../../lib/odyssey/config.ts";
import { chooseJobAction, type FormState } from "../actions.ts";

type Choice = { code: string; title: string; icon: string; description: string; world: string; full: boolean; used: number; capacity: number; tasks: { title: string; description: string }[] };

export function JobChooser({ choices }: { choices: Choice[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(chooseJobAction, {});
  const job = choices.find((c) => c.code === selected);
  return (
    <div className="stack">
      <div className="job-grid">
        {choices.map((c) => (
          <button key={c.code} type="button" className="job-option" aria-pressed={selected === c.code} disabled={c.full} onClick={() => setSelected(c.code)}>
            <span className="job-icon" aria-hidden="true">{c.icon}</span>
            <strong>{c.title}</strong>
            <small>{c.world}{c.full ? " · 자리 없음" : ` · ${c.capacity - c.used}자리 남음`}</small>
          </button>
        ))}
      </div>
      {job ? (
        <form action={action} className="job-detail">
          <strong>{job.icon} {job.title}</strong>
          <p>{job.description}</p>
          <ul>{job.tasks.map((t) => <li key={t.title}><b>{t.title}</b> — {t.description}</li>)}</ul>
          <input type="hidden" name="jobCode" value={job.code} />
          {state.ok === false && state.message ? <p className="notice notice--error" role="alert">{state.message}</p> : null}
          <button className="btn btn--wide" disabled={pending}>{pending ? "정하는 중…" : `${josa(job.title, "으로", "로")} 시작하기`}</button>
        </form>
      ) : <p className="notice notice--info">직업을 누르면 어떤 일을 하는지 볼 수 있어요.</p>}
    </div>
  );
}
