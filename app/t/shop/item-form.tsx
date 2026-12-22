"use client";
// 꿈 상점 상품 입력(교사). 새 간식은 위쪽 빠른 선택(초콜릿·사탕·젤리·특식 과자, 급식 1등 같은 이용권)을 누르면 그림·이름·설명·권장 가격이 채워진다.
// 빠른 선택만으로는 진열되지 않고, 선생님이 "진열하기"를 눌러야 진열대에 생긴다.
import { useActionState, useState } from "react";
import { SHOP, SHOP_PRESETS, isSnack, SHOP_TICKETS } from "@/lib/odyssey/shop.ts";
import { ShopIcon } from "../../_components/shop-icon.tsx";
import { saveShopItemAction, type FormState } from "../../actions.ts";

export type ItemDefaults = { id?: string; name: string; icon: string; description: string; price: number; stock: number; weeklyLimit: number };

export function ItemForm({ item, submit, presets = false }: { item: ItemDefaults; submit: string; presets?: boolean }) {
  const [v, setV] = useState(item);
  const [picked, setPicked] = useState<string | null>(null);
  const set = <K extends keyof ItemDefaults>(k: K, value: ItemDefaults[K]) => setV((old) => ({ ...old, [k]: value }));
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const result = await saveShopItemAction(prev, form);
    // 새 간식을 진열했으면 칸을 비워, 같은 간식을 두 번 올리지 않게 한다
    if (result.ok && !item.id) { setV(item); setPicked(null); }
    return result;
  }, {});
  const uid = item.id ?? "new";
  return (
    <form action={action} className="stack">
      {item.id ? <input type="hidden" name="itemId" value={item.id} /> : null}
      {presets ? (
        <div className="preset-pick" role="group" aria-label="빠른 선택">
          <span className="preset-title">빠른 선택 <small className="muted">누르면 아래 칸이 채워져요</small></span>
          {([["간식", SHOP_PRESETS], ["이용권", SHOP_TICKETS]] as const).map(([label, list]) => (
          <div key={label} className="preset-row" role="group" aria-label={label}>
            {list.map((p) => (
              <button key={p.key} type="button" className={`preset-card${picked === p.key ? " is-on" : ""}`} aria-pressed={picked === p.key}
                onClick={() => { setV({ ...item, name: p.name, icon: p.icon, description: p.description, price: p.price, stock: p.stock, weeklyLimit: p.weeklyLimit }); setPicked(p.key); }}>
                <span className="preset-art"><ShopIcon icon={p.icon} size={56} /></span>
                <b>{p.name}</b>
                <small>{p.price.toLocaleString("ko-KR")}꿈</small>
              </button>
            ))}
          </div>
          ))}
        </div>
      ) : null}
      <fieldset className="icon-pick" disabled={pending}>
        <legend>그림</legend>
        {SHOP.icons.map((icon) => (
          <label key={icon} className="icon-chip">
            <input type="radio" name="icon" value={icon} checked={v.icon === icon} onChange={() => set("icon", icon)} />
            <span><ShopIcon icon={icon} size={30} /></span>
          </label>
        ))}
      </fieldset>
      <p className="muted">{isSnack(v.icon) ? "🍬 간식 그림이에요. 한 학생이 간식 전체에서 한 주에 한 개만 살 수 있어요." : "🎟️ 간식이 아닌 그림이에요. ‘간식 한 주에 한 번’에 세지 않아요."}</p>
      <fieldset className="shop-fields" disabled={pending}>
        <label className="field"><span>이름</span><input className="input" name="name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={SHOP.nameMax} required placeholder="예: 초콜릿" id={`name-${uid}`} /></label>
        <label className="field"><span>한 줄 설명</span><input className="input" name="description" value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={SHOP.descriptionMax} placeholder="예: 달콤하게 꿈 충전" /></label>
        <label className="field"><span>가격(꿈)</span><input className="input" type="number" name="price" value={v.price} onChange={(e) => set("price", Number(e.target.value))} min={SHOP.minPrice} max={SHOP.maxPrice} step={10} required /></label>
        <label className="field"><span>남은 수량</span><input className="input" type="number" name="stock" value={v.stock} onChange={(e) => set("stock", Number(e.target.value))} min={0} max={SHOP.maxStock} required /></label>
        <label className="field"><span>한 사람 한 주에</span><input className="input" type="number" name="weeklyLimit" value={v.weeklyLimit} onChange={(e) => set("weeklyLimit", Number(e.target.value))} min={0} max={SHOP.maxWeeklyLimit} required /><small className="muted">0이면 제한 없음</small></label>
      </fieldset>
      <button className="btn" disabled={pending}>{pending ? "저장하는 중…" : submit}</button>
      {state.message ? <p className={`notice ${state.ok ? "notice--ok" : "notice--error"}`} role="status">{state.message}</p> : null}
    </form>
  );
}
