"use client";
// 오늘의 업무: 카드를 한눈에 펼쳐 놓고 하나를 고르면 기록 창이 뜬다. 친구에게서 이어받을 일에는 표시만 붙인다.
import { useState } from "react";
import { submitTaskAction } from "../actions.ts";
import { WorkDialog } from "./work-dialog.tsx";

export type BoardTask = {
  key: string; icon: string; title: string; description: string; proofMode: string; required: boolean; pair: boolean;
  /** 오늘 기록했는지: done 확인됨, waiting 확인 기다림 */
  today: "done" | "waiting" | null;
  /** 지금은 기록할 수 없는 까닭(다른 요일, 기본 업무가 먼저 …) */
  blocked: { short: string; long: string } | null;
  /** 이어받을 일이면 넘겨준 직업과 그 친구가 한 일 */
  from: { job: string; title: string } | null;
};

export function TaskBoard({ tasks, closed, friends }: { tasks: BoardTask[]; closed?: string; friends: { id: string; name: string }[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState("");
  return (
    <div className="task-board">
      <div className="task-cards">
        {tasks.map((t) => (
          <button key={t.key} type="button" className={`task-card${t.required ? " task-card--first" : ""}${t.from && !t.today ? " task-card--passed" : ""}${t.blocked ? " task-card--off" : ""}`}
            aria-haspopup="dialog" onClick={() => { setDone(""); setPicked(t.key); }}>
            <span className="task-card-icon" aria-hidden="true">{t.icon}</span>
            <strong>{t.title}</strong>
            {t.today ? <span className={`pill ${t.today === "done" ? "pill--leaf" : "pill--sun"}`}>{t.today === "done" ? "확인 완료" : "확인 기다림"}</span>
              : t.required ? <span className="pill">매일 먼저 해요</span>
              : t.from ? <span className="pill pill--violet">{t.from.job}의 일 이어받기</span>
              : t.blocked ? <span className="pill pill--gray">{t.blocked.short}</span> : null}
          </button>
        ))}
      </div>
      {done ? <p className="notice notice--ok" role="status">🎉 {done}</p> : <p className="muted task-hint">카드를 눌러 사진과 글로 남겨요.</p>}
      {tasks.map((t) => (
        <WorkDialog key={t.key} open={picked === t.key} onClose={() => setPicked((now) => (now === t.key ? null : now))} onDone={(message) => { setPicked(null); setDone(message); }}
          icon={t.icon} title={t.title} description={t.description} proofMode={t.proofMode} pair={t.pair} friends={t.proofMode === "peer" ? friends : undefined}
          note={t.from && !t.today ? <p className="notice notice--info">🔗 {t.from.job} 친구가 ‘{t.from.title}’ 일을 끝냈어요. 이어서 해 볼래요?</p> : null}
          fields={{ taskKey: t.key }} action={submitTaskAction}
          blocked={closed ?? (t.today ? "오늘은 이미 기록했어요. 내일 또 기록할 수 있어요." : t.blocked?.long)} />
      ))}
    </div>
  );
}
