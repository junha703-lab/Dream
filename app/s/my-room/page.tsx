import { requireFeature } from "@/lib/server/session.ts";
import { growthStage } from "@/lib/odyssey/unlocks.ts";
import { myRoom } from "@/lib/server/services/world.ts";
import { ROOM_ITEMS, ROOM_SLOTS, nextRoomItem, roomItem, type RoomSlot } from "@/lib/odyssey/world.ts";
import { josa, won } from "@/lib/odyssey/config.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { LockedView } from "../../_components/locked-view.tsx";
import { ActionForm } from "../../_components/action-form.tsx";
import { AvatarEditor } from "../../_components/avatar-editor.tsx";
import { RoomScene } from "../../_components/room-scene.tsx";
import { roomAction } from "../../actions.ts";

export default async function MyRoomPage() {
  const gate = await requireFeature("my_room");
  if (gate.locked) return <LockedView feature="my_room" requirement={gate.requirement} />;
  const { db, student, open } = gate;
  const stage = student.stageOverride ?? growthStage(gate.open, gate.progress.donations, gate.progress.badgesEarned);
  const { look, best } = await myRoom(db, student.id);
  const next = nextRoomItem(best);
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const placed = Object.values(look).map((key) => roomItem(key)?.name).join(", ");
  return (
    <>
      <section className="card stack">
        <div><h2 className="page-lead">{student.name}님의 방</h2>
          <p className="muted">소품은 돈을 쓰지 않고, 저축이 목표에 닿을 때마다 열려요. 한 번 열린 소품은 저축을 찾아도 그대로 있어요.</p></div>
        <RoomScene look={look} hair={student.avatarHair} badgeIcon={badge?.icon ?? null} stage={stage} label={`내 방: ${placed}`} />
        <p className="notice notice--info">{next ? <>다음 소품은 <strong>{josa(next.name, "이에요", "예요")}</strong>. 저축이 {won(next.required)}에 닿으면 열려요. (가장 많았을 때 {won(best)})</> : "모든 소품을 열었어요!"}</p>
      </section>
      <section className="card stack">
        <div><span className="eyebrow">방 꾸미기</span><h2>자리마다 하나씩 놓을 수 있어요</h2><p className="muted">놓은 소품을 한 번 더 누르면 치워요.</p></div>
        {(Object.keys(ROOM_SLOTS) as RoomSlot[]).map((slot) => (
          <div key={slot} className="room-slot">
            <strong>{ROOM_SLOTS[slot]}</strong>
            <div className="row">
              {ROOM_ITEMS.filter((i) => i.slot === slot).map((i) => {
                const isOpen = best >= i.required;
                const on = look[slot] === i.key;
                return (
                  <ActionForm key={i.key} action={roomAction} inline>
                    <input type="hidden" name="item" value={i.key} />
                    <button className={`btn btn--small ${on ? "" : "btn--ghost"}`} aria-pressed={on} disabled={!isOpen}>
                      {isOpen ? i.icon : "🔒"} {i.name}{on ? " ✓" : isOpen ? "" : ` · ${won(i.required)}`}
                    </button>
                  </ActionForm>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      <AvatarEditor hair={student.avatarHair} background={student.avatarBackground} icon={student.jobIcon} badgeIcon={badge?.icon ?? null} stage={stage} />
    </>
  );
}
