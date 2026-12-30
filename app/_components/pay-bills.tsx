"use client";
// 집·자리의 "미리 내기" 창과, 주급날 아침에 뜨는 주거비 고지서.
import { useRef, useState } from "react";
import { payBillAction } from "../actions.ts";
import type { Bills } from "../../lib/server/services/bills.ts";
import { ActionForm } from "./action-form.tsx";

const ggum = (n: number) => `${n.toLocaleString("ko-KR")}꿈`;

function Pay({ op, label, ghost }: { op: "rent" | "fee" | "fee_back"; label: string; ghost?: boolean }) {
  return (
    <ActionForm action={payBillAction} inline>
      <input type="hidden" name="op" value={op} />
      <button className={`btn btn--small${ghost ? " btn--ghost" : ""}`}>{label}</button>
    </ActionForm>
  );
}

export function PayBills({ bills, cash, rentFrom }: { bills: Bills; cash: number; rentFrom: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { rent, fee } = bills;
  const lack = (amount: number) => cash < amount ? <span className="bill-lack">{ggum(amount - cash)} 모자라요</span> : null;
  return (
    <>
      <button type="button" className="btn" onClick={() => dialog.current?.showModal()}>미리 내기</button>
      <dialog ref={dialog} className="bill-dialog" aria-labelledby="bill-title">
        <div className="bill-body">
          <header><h2 id="bill-title">미리 내기</h2><button type="button" className="bill-close" aria-label="닫기" onClick={() => dialog.current?.close()}>✕</button></header>
          <p className="muted">지금 가진 현금 <b>{ggum(cash)}</b></p>
          <div className="bill-row">
            <span aria-hidden="true">🏛️</span>
            <div><strong>이번 주 주거비</strong><small>{ggum(rent.amount)}</small></div>
            {rent.state === "paid" ? <span className="bill-done">✓ 냈어요</span>
              : rent.state === "none" ? <span className="muted">{bills.week < rentFrom ? `${rentFrom}주차부터 내요` : "낼 돈이 없어요"}</span>
              : lack(rent.amount) ?? <Pay op="rent" label="내기" />}
          </div>
          <div className="bill-row">
            <span aria-hidden="true">🎟️</span>
            <div><strong>자리 선점비</strong><small>{ggum(fee.amount)}</small></div>
            {fee.state === "paid" ? <span className="bill-paid"><span className="bill-done">✓ 냈어요</span><Pay op="fee_back" label="돌려받기" ghost /></span>
              : fee.state === "closed" ? <span className="muted">자리 바꾸기가 끝났어요</span>
              : lack(fee.amount) ?? <Pay op="fee" label="내기" />}
          </div>
        </div>
      </dialog>
    </>
  );
}

/** 주급날 아침 고지서. "나중에"를 누르면 이번에는 닫히고, 다시 들어오면 낼 때까지 또 보인다 */
export function RentBill({ amount, cash, week }: { amount: number; cash: number; week: number }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const enough = cash >= amount;
  return (
    <div className="unlock-backdrop" role="dialog" aria-modal="true" aria-labelledby="rent-bill-title">
      <div className="unlock-modal rent-bill">
        <span className="rent-bill-icon" aria-hidden="true">🏛️</span>
        <p className="voyage">{week}주차 주거비 고지서</p>
        <h2 id="rent-bill-title">{ggum(amount)}</h2>
        <p className="muted">{enough ? "오늘은 주급날이에요. 지금 직접 낼 수 있어요." : `지금은 ${ggum(amount - cash)} 모자라요. 오늘 정산 때 주급을 받고 나서 나가요.`}</p>
        <div className="row" style={{ justifyContent: "center" }}>
          {enough ? <Pay op="rent" label="지금 내기" /> : null}
          <button type="button" className={`btn btn--small${enough ? " btn--ghost" : ""}`} onClick={() => setHidden(true)}>{enough ? "나중에" : "알겠어요"}</button>
        </div>
      </div>
    </div>
  );
}
