"use client";
// 레벨업 축하. 아이가 꾸민 캐릭터가 몸을 웅크렸다가 두 팔을 들고 뛰어오르고, 막대가 빛나며 차오르면 숫자가 새 레벨로 바뀐다.
// 움직임은 모두 CSS(transform·opacity)라 태블릿에서도 가볍고, "동작 줄이기"를 켠 기기에서는 마지막 모습만 보인다.
import { useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { markLevelSeenAction } from "../actions.ts";
import { AvatarFigure } from "./avatar.tsx";

export type LevelUpInfo = { from: number; to: number; message: string; rank: string | null; opened: { key: string; name: string; art: ReactNode }[] };
const COLORS = ["#ffc93c", "#ff7a6b", "#4cc38a", "#4aa8ff", "#b48cff", "#ff9ccf"];

export function LevelUp({ info, hair, badgeIcon, stage }: { info: LevelUpInfo; hair: string; badgeIcon: string | null; stage: number }) {
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  if (hidden) return null;
  const close = () => { setHidden(true); start(() => markLevelSeenAction(info.to)); };
  return (
    <div className="levelup" role="dialog" aria-modal="true" aria-labelledby="levelup-title">
      <div className="levelup-body">
        <div className="levelup-stage" aria-hidden="true">
          <span className="levelup-rays" />
          {Array.from({ length: 28 }, (_, i) => {
            const angle = (i / 28) * Math.PI * 2, far = 110 + (i * 37) % 70;
            return <i key={i} className="levelup-bit" style={{ "--x": `${Math.round(Math.cos(angle) * far)}px`, "--y": `${Math.round(Math.sin(angle) * far * .8 - 50)}px`, "--r": `${(i * 97) % 540}deg`, "--d": `${1.18 + (i % 4) * .04}s`, background: COLORS[i % COLORS.length], borderRadius: i % 3 ? 3 : 99 } as CSSProperties} />;
          })}
          <svg className="levelup-hero" viewBox="0 0 240 260">
            <ellipse className="lv-shadow" cx="120" cy="246" rx="44" ry="7" fill="#1f3b4a" opacity=".2" />
            <g className="lv-jump"><g className="lv-squash"><g transform="translate(40 54)"><AvatarFigure hair={hair} badgeIcon={badgeIcon} stage={stage} /></g></g></g>
          </svg>
        </div>
        <h2 id="levelup-title" className="levelup-level" aria-label={`레벨 ${info.to}에 올랐어요`}>
          <span aria-hidden="true">Lv.</span><span className="levelup-num" aria-hidden="true"><b className="is-old">{info.from}</b><b className="is-new">{info.to}</b></span>
        </h2>
        <div className="levelup-bar" aria-hidden="true"><small>{info.from}</small><span className="levelup-track"><i /><em>✦</em></span><small>{info.to}</small></div>
        <p className="levelup-msg">{info.message}</p>
        {info.rank ? <p className="levelup-rank">⚓ 이제 <b>{info.rank}</b>! 새 장비와 배경이 열렸어요.</p> : null}
        {info.opened.length ? (
          <div className="levelup-gifts"><strong>🎁 새로 열린 방 소품</strong>
            <ul>{info.opened.map((o, i) => <li key={o.key} style={{ animationDelay: `${2.2 + i * .12}s` }}>{o.art}<span>{o.name}</span></li>)}</ul></div>
        ) : null}
        <button className="btn btn--wide levelup-go" onClick={close}>계속 항해하기</button>
      </div>
    </div>
  );
}
