"use client";
// 한 일을 남기는 창: 사진을 넣고 아래에 이야기를 쓴다. 닫았다 열어도 쓰던 것이 남아 있다.
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormState } from "../actions.ts";
import { PHOTO } from "../../lib/odyssey/config.ts";

/** 업무 종류마다 한 줄로만 알려 주는 쓰기 도움말 */
const HINT: Record<string, string> = {
  act: "누구에게, 무엇을, 어떻게 했는지 적어 보세요…",
  photo: "무엇을 했고 어떻게 됐는지 적어 보세요…",
  result: "무엇을 만들었는지 적어 보세요…",
  peer: "친구와 무엇을 했는지 적어 보세요…",
  checklist: "확인한 곳과 결과를 적어 보세요…",
};
const STARTERS = ["오늘 나는 ", "가장 재미있었던 점은 ", "다음에는 "];
const TEXT = { min: 5, max: 300 };

/** 긴 쪽을 줄여 JPEG로 다시 그린다. 용량이 작아지고 사진에 숨은 위치 정보도 사라진다 */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [side, quality] of [[PHOTO.maxSide, .8], [PHOTO.maxSide, .6], [900, .6], [640, .5]]) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const pen = canvas.getContext("2d");
      if (!pen) break;
      pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob && blob.size <= PHOTO.maxBytes) return blob;
    }
    throw new Error("too big");
  } finally { URL.revokeObjectURL(url); }
}

export function WorkDialog({ open, onClose, onDone, icon, title, description, note, proofMode, blocked, friends, pair, fields, action, savedPhotoId, submitLabel = "기록하기" }: {
  open: boolean; onClose: () => void; onDone: (message: string) => void;
  icon: string; title: string; description: string; note?: ReactNode; proofMode: string;
  /** 지금 기록할 수 없는 까닭. 있으면 안내만 보여 준다 */
  blocked?: string;
  friends?: { id: string; name: string }[]; pair?: boolean;
  fields: Record<string, string>; action: (prev: FormState, form: FormData) => Promise<FormState>;
  savedPhotoId?: string | null; submitLabel?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [friend, setFriend] = useState("");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoState, setPhotoState] = useState<"" | "busy" | "bad">("");
  const [state, submit, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const result = await action(prev, form).catch((): FormState => ({ ok: false, message: "보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. 쓴 글은 그대로 있어요." }));
    if (result.ok) { setText(""); setFriend(""); setPhoto(null); onDone(result.message ?? "기록했어요!"); return {}; }
    return result;
  }, {});

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setPhotoState("busy");
    try { const blob = await shrink(file); setPhoto({ blob, url: URL.createObjectURL(blob) }); setPhotoState(""); }
    catch { setPhotoState("bad"); }
  };
  const start = (words: string) => {
    const next = (text && !/\s$/.test(text) ? `${text} ` : text) + words;
    if (next.length > TEXT.max) return;
    setText(next);
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(next.length, next.length); });
  };
  const input = (camera: boolean) => <input type="file" accept="image/*" capture={camera ? "environment" : undefined} disabled={pending} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />;
  const left = TEXT.min - text.trim().length;
  const todo = left > 0 ? "한 일을 써 주세요" : friends && !friend ? "친구를 골라 주세요" : "";
  const shown = photo?.url ?? (savedPhotoId ? `/photo/${savedPhotoId}` : null);

  return (
    <dialog ref={dialog} className="work-dialog" onClose={onClose} aria-label={`${title} 기록하기`}>
      <form className="work-form" onSubmit={(e) => {
        e.preventDefault();
        if (todo || pending || photoState === "busy") return;
        const form = new FormData();
        for (const [k, v] of Object.entries(fields)) form.set(k, v);
        form.set("summary", text);
        if (friends) form.set("friendId", friend);
        if (photo) form.set("photo", new File([photo.blob], "photo.jpg", { type: "image/jpeg" }));
        startTransition(() => submit(form));
      }}>
        <header className="work-bar">
          <button type="button" className="work-close" onClick={onClose} aria-label="닫기"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4 16 16M16 4 4 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
          {blocked ? null : <>
            <span className="work-todo" aria-live="polite">{photoState === "busy" ? "사진을 준비하고 있어요" : text ? todo : ""}</span>
            <button className="work-send" disabled={Boolean(todo) || pending || photoState === "busy"}>{pending ? "보내는 중…" : submitLabel}</button>
          </>}
        </header>
        <div className="work-body">
          <div className="work-title"><h3>{icon} {title}</h3><p>{description}</p></div>
          {note}
          {blocked ? <p className="notice notice--info">{blocked}</p> : <>
            {state.message ? <p className="notice notice--error" role="alert">{state.message}</p> : null}
            {shown ? (
              <div className="work-photo">
                {/* eslint-disable-next-line @next/next/no-img-element -- 로그인한 사람만 보는 사진이라 이미지 최적화 서버를 거치지 않는다 */}
                <img src={shown} alt="고른 사진 미리 보기" />
                <div className="work-photo-tools">
                  <label className="work-chip">{input(false)}바꾸기</label>
                  {photo ? <button type="button" className="work-chip" onClick={() => setPhoto(null)}>빼기</button> : null}
                </div>
              </div>
            ) : (
              <div className="work-drop">
                <label className="work-pick">{input(false)}<svg width="42" height="42" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M6 3h11a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm9.2 3.4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM5 16.6c0 .8.6 1.4 1.4 1.4h10.2c.8 0 1.4-.6 1.4-1.4l-5.3-4.9a1.7 1.7 0 0 0-2.3 0Z" /><path d="M21.6 7.5v10.3a3.8 3.8 0 0 1-3.8 3.8H7.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" fill="none" /></svg><span>사진</span></label>
                <label className="work-pick">{input(true)}<svg width="42" height="42" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M9.3 4h5.4c.5 0 1 .3 1.3.700l1 1.6H19a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9.3a3 3 0 0 1 3-3h2l1-1.6C8.3 4.3 8.8 4 9.3 4ZM12 8.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4Zm0 1.9a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6Z" /></svg><span>카메라</span></label>
              </div>
            )}
            {photoState === "bad" || photo ? <p className={`work-photo-note${photoState === "bad" ? " work-photo-note--bad" : ""}`} role="status">{photoState === "bad" ? "이 사진은 열 수 없어요. 다른 사진을 골라 주세요." : "친구 얼굴이 나왔다면 허락을 받아요"}</p> : null}
            <textarea ref={area} className="work-text" aria-label="무엇을 했나요?" maxLength={TEXT.max} value={text} onChange={(e) => setText(e.target.value)} placeholder={HINT[proofMode] ?? HINT.act} disabled={pending} />
          </>}
        </div>
        {blocked ? null : (
          <footer className="work-foot">
            {friends ? (
              <fieldset className="work-friends">
                <legend>{pair ? "함께한 친구" : "확인해 줄 사람"}</legend>
                {friends.map((f) => <label key={f.id} className="friend-chip"><input type="radio" name={`friend-${title}`} value={f.id} checked={friend === f.id} onChange={() => setFriend(f.id)} /><span>{f.name}</span></label>)}
                {pair ? null : <label className="friend-chip"><input type="radio" name={`friend-${title}`} value="teacher" checked={friend === "teacher"} onChange={() => setFriend("teacher")} /><span>선생님</span></label>}
              </fieldset>
            ) : null}
            <div className="work-starters" role="group" aria-label="막막하면 눌러 보세요">
              {STARTERS.map((w) => <button key={w} type="button" disabled={pending} onClick={() => start(w)}><i aria-hidden="true">+</i>{w.trim()}</button>)}
              <small>{text.length}/{TEXT.max}</small>
            </div>
          </footer>
        )}
      </form>
    </dialog>
  );
}
