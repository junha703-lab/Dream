"use client";
import { useState, useTransition } from "react";
import { josa } from "../../lib/odyssey/config.ts";
import { useRouter } from "next/navigation";
import { markUnlocksSeenAction } from "../actions.ts";

type Unlock = { feature: string; label: string; voyage: string; message: string; path: string };

/** 새로 열린 기능을 하나씩 짧게 축하한다. 닫으면 다시 보이지 않는다. */
export function UnlockCelebration({ unlocks }: { unlocks: Unlock[] }) {
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  if (hidden || !unlocks.length) return null;
  const current = unlocks[index];
  const last = index >= unlocks.length - 1;
  const finish = (go?: string) => {
    setHidden(true);
    start(async () => { await markUnlocksSeenAction(); if (go) router.push(go); });
  };
  return (
    <div className="unlock-backdrop" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
      <div className="unlock-modal" key={current.feature}>
        <span className="compass" aria-hidden="true">🧭</span>
        <p className="voyage">🔓 {current.voyage}</p>
        <h2 id="unlock-title">{josa(current.label, "이", "가")} 열렸어요</h2>
        <p className="muted">{current.message}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          {last ? <button className="btn" onClick={() => finish(current.path)}>살펴보기</button> : <button className="btn" onClick={() => setIndex(index + 1)}>다음 ({index + 1}/{unlocks.length})</button>}
          <button className="btn btn--ghost" onClick={() => finish()}>나중에</button>
        </div>
        <span className="wave-strip" aria-hidden="true" />
      </div>
    </div>
  );
}
