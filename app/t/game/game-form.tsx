"use client";
import { useActionState } from "react";
import { saveGameAction, type FormState } from "../../actions.ts";
import { GAME } from "@/lib/odyssey/game.ts";

export function GameForm({ game }: { game?: { id: string; title: string; url: string; description: string } }) {
  // 실패하면 적은 내용을 그대로 두고, 새 게임을 올린 뒤에는 칸을 비운다
  const [state, action, pending] = useActionState<FormState & { values?: { title: string; url: string; description: string }; n?: number }, FormData>(async (prev, form) => {
    const result = await saveGameAction(prev, form);
    const values = { title: String(form.get("title") ?? ""), url: String(form.get("url") ?? ""), description: String(form.get("description") ?? "") };
    return { ...result, values: result.ok && !game ? undefined : values, n: (prev.n ?? 0) + 1 };
  }, {});
  const v = state.values ?? game;
  return (
    <form action={action} className="stack" key={state.n ?? 0}>
      {game ? <input type="hidden" name="gameId" value={game.id} /> : null}
      <label className="field"><span>게임 이름</span><input className="input" name="title" defaultValue={v?.title} maxLength={GAME.titleMax} placeholder="예: 분수 피자 가게" required /></label>
      <label className="field"><span>링크 (https://)</span><input className="input" name="url" type="url" pattern="https://.+" defaultValue={v?.url} maxLength={GAME.urlMax} placeholder="https://" required /></label>
      <label className="field"><span>한 줄 설명 (안 써도 돼요)</span><input className="input" name="description" defaultValue={v?.description} maxLength={GAME.descriptionMax} /></label>
      {state.message ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
      <button className="btn" disabled={pending} style={{ justifySelf: "start" }}>{pending ? "저장하는 중…" : game ? "고치기" : "게임 올리기"}</button>
    </form>
  );
}
