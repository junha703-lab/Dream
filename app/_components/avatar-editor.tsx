"use client";
// 캐릭터 꾸미기. 분류(머리·색·얼굴·옷·소품·배경)를 골라 하나씩 바꾸고, 바로 미리 본다.
import { useActionState, useState } from "react";
import { avatarAction, type FormState } from "../actions.ts";
import { AVATAR_BACKGROUND, AVATAR_HAIR, AVATAR_PARTS, encodeLook, parseLook, type AvatarLook, type AvatarPart } from "../../lib/odyssey/world.ts";
import { Avatar } from "./avatar.tsx";

type Tab = "hair" | AvatarPart | "bg";
const TABS: { key: Tab; label: string }[] = [
  { key: "hair", label: "머리 모양" }, { key: "hc", label: "머리 색" }, { key: "sk", label: "피부" }, { key: "ey", label: "눈" },
  { key: "mo", label: "표정" }, { key: "ou", label: "옷 색" }, { key: "ac", label: "소품" }, { key: "bg", label: "배경" },
];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function AvatarEditor({ hair: savedHair, background: savedBackground, icon, badgeIcon, stage = 1 }: { hair: string; background: string; icon: string | null; badgeIcon: string | null; stage?: number }) {
  const [look, setLook] = useState<AvatarLook>(() => parseLook(savedHair));
  const [background, setBackground] = useState(savedBackground);
  const [tab, setTab] = useState<Tab>("hair");
  const [state, action, pending] = useActionState<FormState, FormData>(avatarAction, {});
  const encoded = encodeLook(look);
  const changed = encoded !== encodeLook(parseLook(savedHair)) || background !== savedBackground;
  const set = (part: keyof AvatarLook, value: string) => setLook((prev) => ({ ...prev, [part]: value }));
  const randomize = () => {
    const next = { hair: pick(Object.keys(AVATAR_HAIR)) } as AvatarLook;
    for (const part of Object.keys(AVATAR_PARTS) as AvatarPart[]) next[part] = pick(Object.keys(AVATAR_PARTS[part].options));
    setLook(next); setBackground(pick(Object.keys(AVATAR_BACKGROUND)));
  };

  let options: { key: string; label: string; color?: string; on: boolean; choose: () => void }[];
  if (tab === "hair") options = Object.entries(AVATAR_HAIR).map(([key, label]) => ({ key, label, on: look.hair === key, choose: () => set("hair", key) }));
  else if (tab === "bg") options = Object.entries(AVATAR_BACKGROUND).map(([key, b]) => ({ key, label: b.label, color: b.color, on: background === key, choose: () => setBackground(key) }));
  else {
    const part = tab;
    options = Object.entries(AVATAR_PARTS[part].options).map(([key, o]) => ({ key, label: o.label, color: "color" in o ? o.color : undefined, on: look[part] === key, choose: () => set(part, key) }));
  }

  return (
    <form action={action} className="card avatar-editor">
      <div className="avatar-stage">
        <Avatar hair={encoded} background={background} icon={icon} badgeIcon={badgeIcon} stage={stage} size={180} />
        <button type="button" className="btn btn--ghost btn--small" onClick={randomize}>🎲 무작위로</button>
      </div>
      <div className="avatar-controls">
        <div><span className="eyebrow">나의 모습</span><h2>캐릭터 꾸미기</h2><p className="muted">장비(허리띠·코트·망토…)는 성장단계가 오르면 저절로 생겨요.</p></div>
        <input type="hidden" name="hair" value={encoded} /><input type="hidden" name="background" value={background} />
        <div className="avatar-tabs" role="tablist" aria-label="꾸밀 곳">
          {TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="avatar-tab" onClick={() => setTab(t.key)}>{t.label}</button>)}
        </div>
        <div className="avatar-options" role="group" aria-label={TABS.find((t) => t.key === tab)?.label}>
          {options.map((o) => (
            <button key={o.key} type="button" className="avatar-option" aria-pressed={o.on} onClick={o.choose}>
              {o.color ? <i className="swatch" style={{ background: o.color }} /> : null}{o.label}
            </button>
          ))}
        </div>
        {state.message && !changed ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
        <div className="row"><button className="btn" disabled={pending || !changed}>{pending ? "저장하는 중…" : "내 모습 저장"}</button>{changed ? <small className="muted">저장해야 다른 화면에도 바뀐 모습이 나와요.</small> : null}</div>
      </div>
    </form>
  );
}
