"use client";
// 캐릭터 꾸미기. 분류(성별·머리·색·얼굴·옷·소품·배경)를 골라 하나씩 바꾸고, 바로 미리 본다.
// 소품과 배경은 성장단계가 오르면 열린다. 막는 것은 서버가 하고(checkLookStage), 여기서는 잠금 표시만 한다.
import { useActionState, useState } from "react";
import { avatarAction, type FormState } from "../actions.ts";
import { AVATAR_BACKGROUND, AVATAR_PARTS, HAIR_BY_GENDER, accessoryStage, backgroundStage, encodeLook, parseLook, withGender, type AvatarLook, type AvatarPart } from "../../lib/odyssey/world.ts";
import { levelForStage } from "../../lib/odyssey/hero.ts";
import { Avatar } from "./avatar.tsx";

type Tab = "hair" | AvatarPart | "bg";
const TABS: { key: Tab; label: string }[] = [
  { key: "ge", label: "성별" }, { key: "hair", label: "머리 모양" }, { key: "hc", label: "머리 색" }, { key: "sk", label: "피부" }, { key: "ey", label: "눈" },
  { key: "mo", label: "표정" }, { key: "ou", label: "옷 색" }, { key: "ac", label: "소품" }, { key: "bg", label: "배경" },
];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function AvatarEditor({ hair: savedHair, background: savedBackground, icon, badgeIcon, stage = 1 }: { hair: string; background: string; icon: string | null; badgeIcon: string | null; stage?: number }) {
  const [look, setLook] = useState<AvatarLook>(() => parseLook(savedHair));
  const [background, setBackground] = useState(savedBackground);
  const [tab, setTab] = useState<Tab>("ge");
  const [state, action, pending] = useActionState<FormState, FormData>(avatarAction, {});
  const encoded = encodeLook(look);
  const changed = encoded !== encodeLook(parseLook(savedHair)) || background !== savedBackground;
  const set = (part: keyof AvatarLook, value: string) => setLook((prev) => ({ ...prev, [part]: value }));
  const hairs = HAIR_BY_GENDER[look.ge] ?? HAIR_BY_GENDER.boy;
  const randomize = () => {
    // 성별은 그대로 두고, 소품·배경은 열린 것 중에서만
    const next = { ...look, hair: pick(hairs).key } as AvatarLook;
    for (const part of Object.keys(AVATAR_PARTS) as AvatarPart[]) if (part !== "ge") next[part] = pick(Object.keys(AVATAR_PARTS[part].options).filter((key) => part !== "ac" || accessoryStage(key) <= stage));
    setLook(next); setBackground(pick(Object.keys(AVATAR_BACKGROUND).filter((key) => backgroundStage(key) <= stage)));
  };

  // 그림으로 골라야 알기 쉬운 것은 작은 미리보기를 보여 준다. lockedAt: 이 단계가 되면 열림
  type Option = { key: string; label: string; color?: string; thumb?: { hair: string; background: string }; lockedAt?: number; on: boolean; choose: () => void };
  const lockOf = (need: number, inUse: boolean) => (need > stage && !inUse ? need : undefined);
  let options: Option[];
  if (tab === "hair") options = hairs.map(({ key, label }) => ({ key, label, thumb: { hair: encodeLook({ ...look, hair: key }), background }, on: look.hair === key, choose: () => set("hair", key) }));
  else if (tab === "bg") options = Object.entries(AVATAR_BACKGROUND).map(([key, b]) => ({ key, label: b.label, thumb: { hair: encoded, background: key }, lockedAt: lockOf(b.stage, key === savedBackground), on: background === key, choose: () => setBackground(key) }));
  else {
    const part = tab;
    options = Object.entries(AVATAR_PARTS[part].options).map(([key, o]) => ({
      key, label: o.label, color: "color" in o ? o.color : undefined,
      thumb: part === "ge" || part === "ac" ? { hair: encodeLook(part === "ge" ? withGender(look, key) : { ...look, [part]: key }), background } : undefined,
      lockedAt: part === "ac" ? lockOf(accessoryStage(key), key === parseLook(savedHair).ac) : undefined, on: look[part] === key, choose: () => (part === "ge" ? setLook((prev) => withGender(prev, key)) : set(part, key)) }));
  }

  return (
    <form action={action} className="card avatar-editor">
      <div className="avatar-stage">
        <Avatar hair={encoded} background={background} icon={icon} badgeIcon={badgeIcon} stage={stage} size={180} />
        <button type="button" className="btn btn--ghost btn--small" onClick={randomize}>🎲 무작위로</button>
      </div>
      <div className="avatar-controls">
        <div><span className="eyebrow">나의 모습</span><h2>캐릭터 꾸미기</h2><p className="muted">지금 {stage}단계예요. 5레벨마다 단계가 오르고, 그때마다 장비는 저절로 생기고, 새 소품과 배경이 열려요.</p></div>
        <input type="hidden" name="hair" value={encoded} /><input type="hidden" name="background" value={background} />
        <div className="avatar-tabs" role="tablist" aria-label="꾸밀 곳">
          {TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="avatar-tab" onClick={() => setTab(t.key)}>{t.label}</button>)}
        </div>
        <div className={`avatar-options${options.some((o) => o.thumb) ? " avatar-options--thumbs" : ""}`} role="group" aria-label={TABS.find((t) => t.key === tab)?.label}>
          {options.map((o) => (
            <button key={o.key} type="button" className="avatar-option" aria-pressed={o.on} disabled={Boolean(o.lockedAt)} onClick={o.choose}>
              {o.thumb ? <span className="avatar-thumb"><Avatar hair={o.thumb.hair} background={o.thumb.background} stage={stage} size={68} />{o.lockedAt ? <b className="avatar-lock">🔒</b> : null}</span> : null}
              {o.color ? <i className="swatch" style={{ background: o.color }} /> : null}{o.lockedAt ? <span>{o.label}<small>Lv.{levelForStage(o.lockedAt)}에 열려요</small></span> : o.label}
            </button>
          ))}
        </div>
        {state.message && (!state.ok || !changed) ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
        <div className="row"><button className="btn" disabled={pending || !changed}>{pending ? "저장하는 중…" : "내 모습 저장"}</button>{changed ? <small className="muted">저장해야 다른 화면에도 바뀐 모습이 나와요.</small> : null}</div>
      </div>
    </form>
  );
}
