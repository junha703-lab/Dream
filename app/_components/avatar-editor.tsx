"use client";
import { useActionState, useState } from "react";
import { avatarAction, type FormState } from "../actions.ts";
import { AVATAR_BACKGROUND, AVATAR_HAIR } from "../../lib/odyssey/world.ts";
import { Avatar } from "./avatar.tsx";

/** 고르는 대로 미리 보고, 저장하면 오늘의 항해와 마이룸에 같은 모습이 나온다. */
export function AvatarEditor({ hair: savedHair, background: savedBackground, icon, badgeIcon, stage = 1 }: { hair: string; background: string; icon: string | null; badgeIcon: string | null; stage?: number }) {
  const [hair, setHair] = useState(savedHair);
  const [background, setBackground] = useState(savedBackground);
  const [state, action, pending] = useActionState<FormState, FormData>(avatarAction, {});
  const changed = hair !== savedHair || background !== savedBackground;
  return (
    <form action={action} className="card avatar-editor">
      <Avatar hair={hair} background={background} icon={icon} badgeIcon={badgeIcon} stage={stage} size={130} />
      <div className="stack">
        <div><span className="eyebrow">나의 모습</span><h2 style={{ fontSize: 19 }}>캐릭터 꾸미기</h2></div>
        <input type="hidden" name="hair" value={hair} /><input type="hidden" name="background" value={background} />
        <div className="amount-buttons" role="group" aria-label="머리 모양">
          {Object.entries(AVATAR_HAIR).map(([key, label]) => <button key={key} type="button" className="btn btn--ghost btn--small" aria-pressed={hair === key} onClick={() => setHair(key)}>{label}</button>)}
        </div>
        <div className="amount-buttons" role="group" aria-label="배경">
          {Object.entries(AVATAR_BACKGROUND).map(([key, b]) => (
            <button key={key} type="button" className="btn btn--ghost btn--small" aria-pressed={background === key} onClick={() => setBackground(key)}><i className="swatch" style={{ background: b.color }} />{b.label}</button>
          ))}
        </div>
        {state.message && !changed ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
        <div><button className="btn" disabled={pending || !changed}>{pending ? "저장하는 중…" : "내 모습 저장"}</button></div>
      </div>
    </form>
  );
}
