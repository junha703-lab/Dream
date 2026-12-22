// 내 캐릭터: 첫날부터 열려 있다. 모습 꾸미기 + 앞으로 얻을 장비 미리보기.
import { studentGate } from "@/lib/server/session.ts";
import { growthStage } from "@/lib/odyssey/unlocks.ts";
import { badgeFor } from "@/lib/odyssey/badges.ts";
import { HERO_GEAR, heroRank } from "@/lib/odyssey/hero.ts";
import { AVATAR_BACKGROUND, AVATAR_PARTS } from "@/lib/odyssey/world.ts";
import { AvatarEditor } from "../../_components/avatar-editor.tsx";
import { Avatar } from "../../_components/avatar.tsx";

/** 이 단계에 새로 열리는 소품·배경 이름 */
const opensAt = (stage: number) => [...Object.values(AVATAR_BACKGROUND), ...Object.values(AVATAR_PARTS.ac.options)].filter((o) => o.stage === stage && o.label !== "없음").map((o) => o.label).join(" · ");

export default async function CharacterPage() {
  const { student, open, progress } = await studentGate();
  const stage = student.stageOverride ?? growthStage(open, progress.donations, progress.badgesEarned);
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  return (
    <>
      <AvatarEditor hair={student.avatarHair} background={student.avatarBackground} icon={student.jobIcon} badgeIcon={badge?.icon ?? null} stage={stage} />
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">성장 장비</span><h2>단계가 오르면 이렇게 달라져요</h2><p className="muted">일하고, 모으고, 나누다 보면 성장단계가 올라가요.</p></div></div>
        <div className="gear-row">
          {[1, ...HERO_GEAR.map((g) => g.stage)].map((s) => (
            <figure key={s} className={`gear-card${s <= stage ? " gear-card--on" : ""}`}>
              <Avatar hair={student.avatarHair} background={student.avatarBackground} stage={s} size={96} />
              <figcaption><b>{s}단계 · {heroRank(s).title}</b><small>{s === 1 ? "기본 옷" : HERO_GEAR.find((g) => g.stage === s)?.name}</small><small className="gear-opens">{opensAt(s)}</small></figcaption>
            </figure>
          ))}
        </div>
      </section>
    </>
  );
}
