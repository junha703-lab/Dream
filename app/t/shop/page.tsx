// 꿈 상점(교사): 상품 진열·고치기·판매 멈춤, 기다리는 교환권 건네기·취소(환불).
import { requireTeacher } from "@/lib/server/session.ts";
import { shopBoard } from "@/lib/server/services/shop.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { DreamBundle, StarField } from "../../_components/dream-art.tsx";
import { ShopIcon } from "../../_components/shop-icon.tsx";
import { giveShopOrdersAction, refundShopOrderAction, toggleShopItemAction } from "../../actions.ts";
import { ItemForm } from "./item-form.tsx";

const n = (v: number) => v.toLocaleString("ko-KR");
const when = (d: Date) => new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" }).format(d);

export default async function TeacherShopPage() {
  const { db, teacher } = await requireTeacher();
  const board = await shopBoard(db, teacher.classId);
  const active = board.items.filter((i) => i.active);
  return (
    <div className="stack">
      <section className="dream-hero dream-hero--teacher">
        <StarField count={34} seed={11} />
        <div className="dream-hero-text">
          <span className="dream-eyebrow">✦ 꿈 상점 관리</span>
          <h1>간식은 주지 않고, 사게 해요</h1>
          <p>학생은 공고 업무로 번 꿈으로 간식이나 이용권을 사고, 교환권을 보여 주면 선생님이 건네요. 누가 무엇을 샀는지는 선생님만 봐요.</p>
          <span className="dream-purse">진열 중 <b>{active.length}</b>개 · 건넬 교환권 <b>{board.waiting.length}</b>장</span>
        </div>
        <DreamBundle size={190} />
      </section>

      <section className="card stack">
        <div><span className="eyebrow">건넬 교환권</span><h2>🎟️ 기다리는 교환권 {board.waiting.length}장</h2></div>
        {board.waiting.length ? (
          <>
            <ActionForm action={giveShopOrdersAction} className="stack">
              <ul className="order-list">
                {board.waiting.map((o) => (
                  <li key={o.id} className="order-row">
                    <label><input type="checkbox" name="orderId" value={o.id} /> <span className="order-icon"><ShopIcon icon={o.itemIcon} size={26} /></span> <b>{o.studentNumber}번 {o.studentName}</b> · {o.itemName} <small className="muted">{n(o.price)}꿈 · {when(o.createdAt)}</small></label>
                  </li>
                ))}
              </ul>
              <button className="btn">고른 교환권 건넸어요</button>
            </ActionForm>
            <details className="shop-details">
              <summary>잘못 샀다면: 구매 취소하고 꿈 돌려주기</summary>
              <ul className="order-list">
                {board.waiting.map((o) => (
                  <li key={o.id} className="list-row">
                    <span className="shop-admin-name"><ShopIcon icon={o.itemIcon} size={22} /> {o.studentNumber}번 {o.studentName} · {o.itemName}</span>
                    <ActionForm action={refundShopOrderAction} inline confirm={`${o.studentName} 학생의 ${o.itemName} 구매를 취소하고 ${n(o.price)}꿈을 돌려줄까요?`}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <button className="btn btn--ghost btn--small">취소·환불</button>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </details>
          </>
        ) : <p className="muted">지금 건넬 교환권이 없어요.</p>}
      </section>

      <div className="grid-2">
        <section className="card stack">
          <div><span className="eyebrow">새 상품</span><h2>진열대에 올리기</h2><p className="muted">간식이나 이용권을 올리면 학생 메뉴에 꿈 상점이 생겨요. 모두 판매를 멈추면 다시 숨어요.</p></div>
          <ItemForm item={{ name: "", icon: "art:choco", description: "", price: 300, stock: 10, weeklyLimit: 1 }} submit="진열하기" presets />
        </section>
        <section className="card stack">
          <div><span className="eyebrow">가격 정하기 도움말</span><h2>💡 얼마가 알맞을까요?</h2></div>
          <ul className="tips">
            <li>주급은 1,000꿈, 주거비는 400꿈이라 한 주에 쓸 수 있는 돈은 600꿈 정도예요.</li>
            <li>작은 간식 <b>200~300꿈</b>이면 ‘지금 살까, 모을까’를 진짜로 고민하게 돼요.</li>
            <li>특별한 간식은 <b>500꿈 이상</b>으로 두고 수량을 적게 해요.</li>
            <li>급식 1등 같은 이용권은 돈이 들지 않아요. 하루 한 명씩 쓰게 수량은 <b>한 주 5장까지</b>로 두고, 쓰는 날 ‘건넸어요’를 눌러요.</li>
            <li><b>간식은 종류와 상관없이 한 학생이 일주일에 한 번</b>만 살 수 있어요. 이용권은 따로 세고, ‘한 사람 한 주에’ 칸으로 정해요.</li>
          </ul>
        </section>
      </div>

      <section className="card stack">
        <div><span className="eyebrow">진열대</span><h2>상품 {board.items.length}개</h2></div>
        {board.items.length ? (
          <ul className="shop-admin-list">
            {board.items.map((item) => (
              <li key={item.id} className={`shop-admin-item${item.active ? "" : " is-off"}`}>
                <div className="list-row">
                  <span className="shop-admin-name"><span className="order-icon"><ShopIcon icon={item.icon} size={30} /></span> <b>{item.name}</b> <small className="muted">{n(item.price)}꿈 · 남은 {item.stock}개 · 팔린 {item.sold}개{item.weeklyLimit ? ` · 한 주 ${item.weeklyLimit}개` : ""}</small>{item.active ? null : <span className="pill pill--warn">판매 멈춤</span>}</span>
                  <ActionForm action={toggleShopItemAction} inline>
                    <input type="hidden" name="itemId" value={item.id} />
                    <input type="hidden" name="active" value={item.active ? "0" : "1"} />
                    <button className="btn btn--ghost btn--small">{item.active ? "판매 멈추기" : "다시 팔기"}</button>
                  </ActionForm>
                </div>
                <details className="shop-details">
                  <summary>고치기 · 수량 채우기</summary>
                  <ItemForm item={{ id: item.id, name: item.name, icon: item.icon, description: item.description, price: item.price, stock: item.stock, weeklyLimit: item.weeklyLimit }} submit="저장하기" />
                </details>
              </li>
            ))}
          </ul>
        ) : <p className="muted">아직 진열한 상품이 없어요. 간식이나 이용권을 올리면 그때 학생 메뉴에 꿈 상점이 생겨요.</p>}
      </section>

      {board.done.length ? (
        <section className="card stack">
          <div><span className="eyebrow">지난 기록</span><h2>건넨·취소한 교환권</h2></div>
          <ul className="order-list">
            {board.done.map((o) => (
              <li key={o.id} className="list-row"><span className="shop-admin-name"><ShopIcon icon={o.itemIcon} size={22} /> {o.studentNumber}번 {o.studentName} · {o.itemName} <small className="muted">{n(o.price)}꿈</small></span><small className="muted">{o.status === "given" ? "건넴" : "취소·환불"} · {o.handledAt ? when(o.handledAt) : ""}</small></li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
