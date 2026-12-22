"use client";
// 맡은 공고의 결과를 내는 단추와 창
import { useState } from "react";
import { postingAction } from "../actions.ts";
import { WorkDialog } from "./work-dialog.tsx";

export function PostingSubmit({ applicationId, icon, title, description, savedPhotoId, closed }: { applicationId: string; icon: string; title: string; description: string; savedPhotoId: string | null; closed?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn--wide" disabled={Boolean(closed)} onClick={() => setOpen(true)}>📸 결과 남기기</button>
      <WorkDialog open={open} onClose={() => setOpen(false)} onDone={() => setOpen(false)} icon={icon} title={title} description={description} proofMode="photo" savedPhotoId={savedPhotoId}
        fields={{ op: "submit", applicationId }} action={postingAction} blocked={closed} submitLabel="제출하기" />
    </>
  );
}
