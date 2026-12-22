// 꿈 상점(학생). 남색 밤하늘 아래 꿈보따리 상점. 지갑이 열리면 함께 열린다.
// 이 화면에는 내 구매만 싣는다. 친구가 무엇을 샀는지는 보이지 않는다.
import Link from "next/link";
import { requireFeature } from "@/lib/server/session.ts";
import { shopView } from "@/lib/server/services/shop.ts";
import { SHOP, afterBuyHint, checkBuy, isSnack } from "@/lib/odyssey/shop.ts";
import { ECONOMY } from "@/lib/odyssey/config.ts";
import { DreamBundle, Moon, StarField } from "../../_components/dream-art.tsx";
import { ShopIcon } from "../../_components/shop-icon.tsx";
import { BuyButton } from "./buy-button.tsx";

const n = (v: number) => v.toLocaleString("ko-KR");
const when = (d: Date) => new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" }).format(d);

export default async function ShopPage() {
  const gate = await requireFeature("wallet");
  if (gate.locked) {
    return (
      <div className="dream-shop">
        <section className="dream-hero dream-hero--locked">
          <StarField count={30} />
          <div className="dream-hero-text">
            <span className="dream-eyebrow">✦ 밤하늘 꿈 상점</span>
            <h1>아직 문이 닫혀 있어요</h1>
            <p>첫 업무를 확인받아 지갑이 열리면 꿈 상점도 함께 열려요.</p>
            <Link className="shop-buy" href="/s">오늘의 항해로</Link>
          </div>
          <DreamBundle size={200} className="is-sleeping" />
        </section>
      </div>
    );
  }
  const { db, student, today } = gate;
  const view = await shopView(db, student.id, student.classId, today);
  const goals = [{ label: "자리 선점비", amount: ECONOMY.seatClaimFee }];
  return (
    <div className="dream-shop">
      <section className="dream-hero">
        <StarField />
        <span className="dream-moon-wrap"><Moon size={70} /></span>
        <div className="dream-hero-text">
          <span className="dream-eyebrow">✦ 밤하늘 꿈 상점 · {view.week}주차</span>
          <h1>꿈보따리 상점</h1>
          <p>공고 업무로 모은 꿈을 간식이나 이용권으로 바꿔요.<br />지금 쓸까, 모아서 더 큰 꿈을 이룰까?</p>
          <span className="dream-purse">💰 내 꿈 <b>{n(student.cash)}</b></span>
        </div>
        <DreamBundle size={250} />
      </section>

      {view.waiting.length ? (
        <section className="dream-section">
          <h2 className="dream-title">🎟️ 내 꿈 교환권 <small>선생님께 보여 주고 받아요</small></h2>
          <div className="ticket-row">
            {view.waiting.map((o) => (
              <div key={o.id} className="dream-ticket">
                <span className="ticket-icon"><ShopIcon icon={o.itemIcon} size={42} /></span>
                <div><b>{o.itemName}</b><small>{when(o.createdAt)} · {n(o.price)}꿈</small></div>
                <span className="ticket-stamp">교환권</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="dream-section">
        <h2 className="dream-title">✨ 오늘의 진열대</h2>
        {view.items.length ? (
          <div className="shop-grid">
            {view.items.map((item, i) => {
              const check = checkBuy({ ...item, active: true }, student.cash, item.boughtThisWeek, view.snacksThisWeek);
              const snackDone = isSnack(item.icon) && view.snacksThisWeek >= SHOP.snacksPerWeek;
              const reason = check.ok ? null
                : item.stock <= 0 ? "다 팔렸어요"
                : snackDone ? "이번 주 간식은 끝!"
                : item.weeklyLimit > 0 && item.boughtThisWeek >= item.weeklyLimit ? "다음 주에 또 만나요"
                : `${n(item.price - student.cash)}꿈 더 모아요`;
              return (
                <article key={item.id} className={`shop-card${item.stock <= 0 ? " is-soldout" : ""}`} style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="shop-orb"><span className="shop-orb-art"><ShopIcon icon={item.icon} size={60} /></span></div>
                  <h3>{item.name}</h3>
                  {item.description ? <p className="shop-desc">{item.description}</p> : null}
                  <p className="shop-price"><span aria-hidden="true">⭐</span> {n(item.price)}<small>꿈</small></p>
                  <p className="shop-meta">
                    {item.stock > 0 ? `남은 수량 ${item.stock}개` : "품절"}
                    {isSnack(item.icon) ? " · 간식은 한 주에 한 번" : item.weeklyLimit > 0 ? ` · 한 주 ${item.weeklyLimit}개까지` : ""}
                  </p>
                  <BuyButton itemId={item.id} icon={item.icon} name={item.name} price={item.price} disabledReason={reason} hint={afterBuyHint(student.cash, item.price, goals)} />
                  {item.stock <= 0 ? <span className="soldout-stamp" aria-hidden="true">SOLD OUT</span> : null}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="dream-empty">
            <DreamBundle size={150} uid="empty" className="is-sleeping" />
            <p>아직 진열대가 비어 있어요. 선생님이 꿈보따리를 채우고 있어요.</p>
          </div>
        )}
      </section>

      <section className="dream-section dream-note">
        <h2 className="dream-title">🌙 꿈 상점 약속</h2>
        <ul>
          <li>간식과 이용권은 출석이나 1인1역처럼 <b>당연히 하는 일</b>로 받는 게 아니라, <b>더 해서 번 꿈</b>으로 사요.</li>
          <li><b>간식은 종류와 상관없이 일주일에 한 번</b>만 살 수 있어요. 가장 먹고 싶은 것을 골라요.</li>
          <li>사고 나면 꿈이 줄어요. 자리 선점비({n(ECONOMY.seatClaimFee)}꿈)나 마이룸 저축 목표({n(ECONOMY.myRoomSavingGoal)}꿈)가 늦어질 수 있어요.</li>
          <li>교환권은 선생님께 보여 주고 간식으로 바꾸거나, 이용권을 쓸 날을 정해요. 무엇을 샀는지는 나와 선생님만 알아요.</li>
        </ul>
      </section>

      {view.history.length ? (
        <section className="dream-section">
          <h2 className="dream-title">📜 지난 구매</h2>
          <ul className="dream-history">
            {view.history.map((o) => (
              <li key={o.id}><ShopIcon icon={o.itemIcon} size={24} /> {o.itemName} <small>{when(o.createdAt)} · {n(o.price)}꿈 · {o.status === "given" ? "받았어요" : "취소하고 꿈을 돌려받았어요"}</small></li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
