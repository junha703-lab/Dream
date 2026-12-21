"use client";
// 꿈 상점 사기 버튼. 사기 전에 남는 꿈을 알려 주고, 사면 꿈보따리가 열리는 축하 화면을 띄운다.
// 카드의 transform·overflow에 갇히지 않도록 축하 화면은 body에 띄운다(결과는 사용자가 누른 뒤에만 생겨 서버 렌더와 어긋나지 않는다).
import { useActionState, useState } from "react";
import { createPortal } from "react-dom";
import { buyShopItemAction, type FormState } from "../../actions.ts";
import { DreamBundle } from "../../_components/dream-art.tsx";
import { josa } from "@/lib/odyssey/config.ts";
import { iconText } from "@/lib/odyssey/shop.ts";
import { ShopIcon } from "../../_components/shop-icon.tsx";

export function BuyButton({ itemId, icon, name, price, disabledReason, hint }: { itemId: string; icon: string; name: string; price: number; disabledReason: string | null; hint: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(buyShopItemAction, {});
  // 닫은 결과를 기억해 두고, 새 결과가 오면 다시 띄운다
  const [dismissed, setDismissed] = useState<FormState | null>(null);
  const shown = state.message && dismissed !== state ? state : null;
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm(`${iconText(icon)} ${josa(name, "을", "를")} ${price.toLocaleString("ko-KR")}꿈에 살까요?\n${hint}`)) e.preventDefault(); }}>
      <input type="hidden" name="itemId" value={itemId} />
      <button className="shop-buy" disabled={pending || Boolean(disabledReason)}>
        {pending ? "담는 중…" : disabledReason ?? <>꿈보따리에 담기</>}
      </button>
      {shown && !shown.ok ? <p className="shop-msg" role="status">{shown.message}</p> : null}
      {shown?.ok ? createPortal(
        <div className="shop-pop" role="dialog" aria-modal="true" aria-label="샀어요">
          <div className="shop-pop-card">
            <div className="shop-pop-art"><DreamBundle size={210} uid={`pop-${itemId}`} /><span className="shop-pop-item"><ShopIcon icon={icon} size={54} /></span></div>
            <h2>꿈보따리에 담았어요!</h2>
            <p>{shown.message}</p>
            <button type="button" className="shop-buy" onClick={() => setDismissed(state)}>좋아요</button>
          </div>
        </div>,
        document.body,
      ) : null}
    </form>
  );
}
