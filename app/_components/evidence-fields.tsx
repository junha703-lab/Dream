"use client";
// 업무·공고 결과를 적는 칸. 예전 앱처럼 '어떻게 남기면 되는지'를 먼저 알려 주고,
// 글쓰기가 막막한 학생을 위해 문장 시작 단추와 글자 수를 보여 준다.
import { useRef, useState } from "react";

const PROOF_HELP: Record<string, { icon: string; title: string; how: string }> = {
  act: { icon: "✍️", title: "한 일을 적어요", how: "무엇을 어떻게 했는지 한 문장으로 적어요. 친구의 이름이나 비밀은 적지 않아요." },
  photo: { icon: "📸", title: "결과물로 남겨요", how: "결과가 보이는 사진을 패들렛·드라이브 등에 올리고 주소를 붙여 넣어요. 주소가 없으면 한 일을 자세히 적어도 돼요." },
  result: { icon: "🧾", title: "만든 결과물을 설명해요", how: "무엇을 만들었는지, 누가 쓸 수 있는지 적어요." },
  peer: { icon: "🤝", title: "함께한 친구가 확인해요", how: "누구와 함께 했는지 적고, 아래에서 그 친구를 골라요." },
  checklist: { icon: "☑️", title: "점검한 내용을 적어요", how: "확인한 곳과 결과를 한 문장으로 적어요. 예: 화분 5개에 물을 줬고 1개는 시들어 있었어요." },
  system: { icon: "⚙️", title: "자동으로 기록돼요", how: "앱 안에서 처리하면 자동으로 남아요." },
};

const STARTERS = ["오늘 나는 ", "그래서 ", "가장 재미있었던 점은 ", "어려웠던 점은 ", "다음에는 "];
export const SUMMARY = { min: 5, max: 300 };

export function EvidenceFields({ proofMode, label = "무엇을 했나요?" }: { proofMode?: string; label?: string }) {
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const help = proofMode ? PROOF_HELP[proofMode] : undefined;
  const add = (starter: string) => {
    const next = (text && !/\s$/.test(text) ? `${text} ` : text) + starter;
    if (next.length > SUMMARY.max) return;
    setText(next);
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(next.length, next.length); });
  };
  const short = text.trim().length < SUMMARY.min;
  return (
    <>
      {help ? (
        <div className="how-box"><span aria-hidden="true">{help.icon}</span><div><strong>{help.title}</strong><p>{help.how}</p></div></div>
      ) : null}
      <label className="field">
        <span>{label}</span>
        <textarea ref={area} className="textarea" name="summary" maxLength={SUMMARY.max} required value={text} onChange={(e) => setText(e.target.value)}
          placeholder="내가 실제로 한 일을 친구에게 설명하듯 적어요." />
      </label>
      <div className="starter-row" role="group" aria-label="문장 시작 도우미">
        <small>막막하면 눌러 보세요 →</small>
        {STARTERS.map((s) => <button key={s} type="button" className="starter" onClick={() => add(s)}>{s.trim()}…</button>)}
      </div>
      <p className={`counter${short ? "" : " counter--ok"}`} aria-live="polite">{short ? `${SUMMARY.min}글자 이상 적어 주세요` : "좋아요! ✓"} · {text.length}/{SUMMARY.max}</p>
      <label className="field">
        <span>결과물 링크 <small className="optional">있으면 넣어요</small></span>
        <input className="input" name="evidenceUrl" type="url" inputMode="url" placeholder="https://로 시작하는 주소" />
      </label>
    </>
  );
}

