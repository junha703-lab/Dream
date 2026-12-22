import { requireFeature } from "@/lib/server/session.ts";
import { growthStage } from "@/lib/odyssey/hero.ts";
import { myRoom } from "@/lib/server/services/world.ts";
import { ROOM_ITEMS, ROOM_SLOTS, nextRoomItems, roomItem, type RoomSlot } from "@/lib/odyssey/world.ts";
import { won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { RoomItemThumb, RoomScene } from "../../_components/room-scene.tsx";
import { roomAction } from "../../actions.ts";

export default async function MyRoomPage() {
  const gate = await requireFeature("my_room");
  if (gate.locked) return <LockedView feature="my_room" requirement={gate.requirement} />;
  const { db, student, open } = gate;
  const stage = student.stageOverride ?? growthStage(gate.progress);
  const { look, best } = await myRoom(db, student.id);
  const next = nextRoomItems(best);
  const openCount = ROOM_ITEMS.filter((i) => best >= i.required).length;
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const placed = Object.values(look).map((key) => roomItem(key)?.name).join(", ");
  return (
    <>
      <section className="card stack">
        <div><h2 className="page-lead">{student.name}님의 방</h2>
          <p className="muted">소품은 꿈을 내고 사지 않아요. 저축이 늘 때마다 저절로 열려요. 한 번 열린 소품은 저축을 찾아도 그대로 있어요.</p></div>
        <RoomScene look={look} hair={student.avatarHair} badgeIcon={badge?.icon ?? null} stage={stage} label={`내 방: ${placed}`} />
        <p className="notice notice--info">{next.length ? <>저축이 <strong>{won(next[0].required)}</strong>에 닿으면 <strong>{next.map((i) => i.name).join(", ")}</strong> 소품이 열려요. (지금까지 가장 많았던 저축 {won(best)})</> : "모든 소품을 열었어요!"}</p>
      </section>
      <section className="card stack">
        <div><span className="eyebrow">방 꾸미기</span><h2>자리마다 하나씩 놓을 수 있어요 <span className="muted">{openCount}/{ROOM_ITEMS.length}</span></h2><p className="muted">놓은 소품을 한 번 더 누르면 치워요.</p></div>
        {(Object.keys(ROOM_SLOTS) as RoomSlot[]).map((slot) => (
          <div key={slot} className="room-slot">
            <strong>{ROOM_SLOTS[slot]}</strong>
            <div className="room-items">
              {ROOM_ITEMS.filter((i) => i.slot === slot).map((i) => {
                const isOpen = best >= i.required;
                const on = look[slot] === i.key;
                return (
                  <ActionForm key={i.key} action={roomAction} inline>
                    <input type="hidden" name="item" value={i.key} />
                    <button className={`room-item${on ? " room-item--on" : ""}`} aria-pressed={on} disabled={!isOpen}>
                      <RoomItemThumb item={i.key} slot={slot} />
                      <b>{i.name}</b><small>{on ? "✓ 놓았어요" : isOpen ? "놓기" : `🔒 저축 ${won(i.required)}`}</small>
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
