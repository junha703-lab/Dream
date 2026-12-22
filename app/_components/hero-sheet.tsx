// 오늘의 항해 맨 위 '캐릭터 시트'. 레벨·경험치·능력치(6역량)·성장 단계 길을 한 장에 보여 준다.
// 친구와 비교하는 순위가 아니라, 내가 해 본 만큼 자라는 모습이다.
import { HERO_GEAR, HERO_RANKS, STAT_MAX, XP_RULE, levelForStage } from "../../lib/odyssey/hero.ts";
import { josa } from "../../lib/odyssey/config.ts";
import type { HeroSheet as Sheet } from "../../lib/server/services/hero.ts";
import { Avatar, TIER_COLOR } from "./avatar.tsx";
import { HeroHex } from "./hero-hex.tsx";

type Props = {
  sheet: Sheet; name: string; date: string; jobTitle: string | null; jobIcon: string | null;
  hair: string; background: string; badge: { icon: string; name: string } | null;
};

export function HeroSheet({ sheet, name, date, jobTitle, jobIcon, hair, background, badge }: Props) {
  const tier = TIER_COLOR[sheet.rank.tier];
  const nextGear = HERO_GEAR.find((g) => g.stage === sheet.stage + 1);
  return (
    <section className="hero-sheet" style={{ ["--tier" as string]: tier }}>
      <div className="hero-portrait">
        <Avatar hair={hair} background={background} icon={jobIcon} badgeIcon={badge?.icon} stage={sheet.stage} size={150} />
        <span className="hero-lv" aria-label={`레벨 ${sheet.level}`}><small>Lv.</small>{sheet.level}</span>
        <a className="hero-edit" href="/s/character">꾸미기</a>
      </div>

      <div className="hero-info">
        <span className="hero-date">{date}</span>
        <h2 className="hero-name">{name}</h2>
        <p className="hero-rank"><span className="hero-title">{sheet.rank.title}</span><span>{jobIcon} {jobTitle ?? "직업 고르기 전"}</span>{badge ? <span>{badge.icon} {badge.name}</span> : null}</p>
        <div className="xp" aria-label={`경험치 ${sheet.current} / ${sheet.need}`}>
          <div className="xp-head"><b>EXP</b><span>{sheet.need ? `${sheet.current} / ${sheet.need}` : "MAX"}</span></div>
          <div className="xp-bar"><i style={{ width: `${sheet.pct}%` }} /></div>
          <small>{sheet.need ? `다음 레벨까지 ${sheet.need - sheet.current} · 업무 확인 +${XP_RULE.perActivity}, ${XP_RULE.dreamsPerXp}꿈 벌 때마다 +1` : "최고 레벨이에요!"}</small>
        </div>
      </div>

      <HeroHex stats={sheet.stats} />

      <div className="hero-stats" aria-label="능력치">
        {sheet.stats.map((s) => (
          <div key={s.key} className="hero-stat" title={`${s.name}: ${s.description}`} data-tip={`${s.name} · ${s.description}`}>
            <span className="hero-stat-name"><em style={{ color: s.color }}>{s.code}</em>{s.stat}</span>
            <span className="hero-stat-bar"><i style={{ width: `${Math.min(100, Math.round((s.value / STAT_MAX) * 100))}%`, background: s.color }} /></span>
            <b>{s.value}<small>/{STAT_MAX}</small></b>
          </div>
        ))}
        <p className="hero-stat-key">{sheet.stats.map((s) => `${s.stat}=${s.name}`).join(" · ")}</p>
      </div>

      <ol className="hero-path" aria-label={`성장 ${HERO_RANKS.length}단계 중 ${sheet.stage}단계`}>
        {HERO_RANKS.map(({ title }, i) => {
          const n = i + 1;
          return (
            <li key={title} className={n < sheet.stage ? "done" : n === sheet.stage ? "now" : ""}>
              <span className="hero-node">{n}</span>
              <small>{title}<em>Lv.{levelForStage(n)}</em></small>
            </li>
          );
        })}
      </ol>
      {nextGear ? <p className="hero-next">Lv.{levelForStage(nextGear.stage)}이 되면 {nextGear.stage}단계! <b>{nextGear.name}</b>{josa(nextGear.name, "을", "를").slice(nextGear.name.length)} 얻어요</p> : <p className="hero-next">모든 장비를 갖췄어요. 멋진 선장님!</p>}
    </section>
  );
}
