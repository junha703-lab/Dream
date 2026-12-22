import { requireFeature } from "@/lib/server/session.ts";
import { growthStage, heroLevel, heroXp } from "@/lib/odyssey/hero.ts";
import { myRoom } from "@/lib/server/services/world.ts";
import { ROOM_ITEMS, ROOM_SLOTS, nextRoomItems, roomItem, roomItemOpen, type RoomSlot } from "@/lib/odyssey/world.ts";
import { josa, won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { RoomItemThumb, RoomScene } from "../../_components/room-scene.tsx";
import { buyRoomItemAction, roomAction } from "../../actions.ts";

export default async function MyRoomPage() {
  const gate = await requireFeature("my_room");
  if (gate.locked) return <LockedView feature="my_room" requirement={gate.requirement} />;
  const { db, student, open } = gate;
  const stage = student.stageOverride ?? growthStage(gate.progress);
  const level = heroLevel(heroXp(gate.progress)).level;
  const { look, owned } = await myRoom(db, student.id, level);
  const next = nextRoomItems(level);
  const openCount = ROOM_ITEMS.filter((i) => roomItemOpen(i, level, owned)).length;
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const placed = Object.values(look).map((key) => roomItem(key)?.name).join(", ");
  return (
    <>
      <section className="card stack">
        <div><h2 className="page-lead">{student.name}님의 방</h2>
          <p className="muted">레벨이 오르면 소품이 저절로 열리고, 더 멋진 소품은 번 꿈으로 살 수 있어요. 한 번 산 소품은 계속 내 것이에요.</p></div>
        <RoomScene look={look} hair={student.avatarHair} badgeIcon={badge?.icon ?? null} stage={stage} label={`내 방: ${placed}`} />
        <p className="notice notice--info">지금 <strong>Lv.{level}</strong> · 가진 꿈 <strong>{won(student.cash)}</strong><br />{next.length ? <>Lv.{next[0].level}에 오르면 <strong>{next.map((i) => i.name).join(", ")}</strong> 소품이 열려요.</> : "레벨로 여는 소품은 모두 열었어요!"}</p>
      </section>
      <section className="card stack">
        <div><span className="eyebrow">방 꾸미기</span><h2>자리마다 하나씩 놓을 수 있어요 <span className="muted">{openCount}/{ROOM_ITEMS.length}</span></h2><p className="muted">놓은 소품을 한 번 더 누르면 치워요.</p></div>
        {(Object.keys(ROOM_SLOTS) as RoomSlot[]).map((slot) => (
          <div key={slot} className="room-slot">
            <strong>{ROOM_SLOTS[slot]}</strong>
            <div className="room-items">
              {ROOM_ITEMS.filter((i) => i.slot === slot).map((i) => {
                const isOpen = roomItemOpen(i, level, owned);
                const forSale = !isOpen && i.price > 0;
                const short = forSale ? i.price - student.cash : 0;
                const on = look[slot] === i.key;
                return (
                  <ActionForm key={i.key} action={forSale ? buyRoomItemAction : roomAction} inline
                    confirm={forSale ? `${josa(i.name, "을", "를")} ${won(i.price)}에 살까요?\n사고 나면 ${won(student.cash - i.price)}이 남아요.` : undefined}>
                    <input type="hidden" name="item" value={i.key} />
                    <button className={`room-item${on ? " room-item--on" : ""}${forSale ? " room-item--sale" : ""}`} aria-pressed={on} disabled={forSale ? short > 0 : !isOpen}>
                      <RoomItemThumb item={i.key} slot={slot} />
                      <b>{i.name}</b><small>{on ? "✓ 놓았어요" : isOpen ? "놓기" : forSale ? `💰 ${won(i.price)}` : `🔒 Lv.${i.level}`}</small>
                      {short > 0 ? <small>{won(short)} 모자라요</small> : null}
                    </button>
                  </ActionForm>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      <a className="card link-card" href="/s/character"><span><b>내 캐릭터 꾸미기</b><small>머리·색·표정·옷·소품을 바꿔 보세요</small></span><span aria-hidden="true">›</span></a>
    </>
  );
}
