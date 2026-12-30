import type { ReactNode } from "react";
import Link from "next/link";
import { studentGate } from "@/lib/server/session.ts";
import { unseenUnlocks } from "@/lib/server/services/progress.ts";
import { growthStage, heroRank, stageForLevel } from "@/lib/odyssey/hero.ts";
import { menuFor } from "@/lib/odyssey/unlocks.ts";
import { pageAttendedDates, pageHasGames, pageHeroSheet } from "@/lib/server/page-data.ts";
import { Avatar } from "../_components/avatar.tsx";
import { FEATURE_INFO, josa } from "@/lib/odyssey/config.ts";
import { BADGE_INFO, badgeFor } from "@/lib/odyssey/badges.ts";
import { unseenBadges } from "@/lib/server/services/growth.ts";
import { addDays, voyageLabel } from "@/lib/odyssey/calendar.ts";
import { attendanceStreak } from "@/lib/odyssey/streak.ts";
import { shopHasItems } from "@/lib/server/services/shop.ts";
import { logoutAction } from "../actions.ts";
import { StudentBottomNav, StudentGroupTabs, StudentMain, StudentSideNav, type NavItem } from "../_components/student-nav.tsx";
import { UnlockCelebration, type Celebration } from "../_components/unlock-celebration.tsx";
import { LevelUp } from "../_components/level-up.tsx";
import { RoomItemThumb } from "../_components/room-scene.tsx";
import { roomItemsBetween } from "@/lib/odyssey/world.ts";
import { Icon } from "../_components/icon.tsx";
import { RentBill } from "../_components/pay-bills.tsx";
import { myBills } from "@/lib/server/services/bills.ts";
import { PracticeBar } from "../_components/practice-bar.tsx";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const { db, student, voyage, open, progress } = await studentGate();
  const stage = student.stageOverride ?? growthStage(progress);
  // 서로 기다릴 필요가 없는 조회는 한꺼번에 보낸다
  const [hasShop, hasGames, newBadges, newUnlocks, hero, attended, bills] = await Promise.all([
    open.has("wallet") ? shopHasItems(db, student.classId) : false,
    pageHasGames(db, student.classId),
    open.has("badges") ? unseenBadges(db, student.id) : [],
    unseenUnlocks(db, student.id),
    pageHeroSheet(db, student.id, stage, progress),
    voyage.rawDay >= 1 ? pageAttendedDates(db, student.id) : null,
    // 주거비 고지서는 주급날(금요일, 쉬는 날이면 목요일)에만 보낸다
    voyage.payday && open.has("housing") ? myBills(db, student.id, student.classId, voyage) : null,
  ]);
  const menu = menuFor(open, progress);
  const items: NavItem[] = [
    { href: "/s", label: "오늘의 항해", icon: "⛵" },
    ...menu.map((m) => ({
      href: FEATURE_INFO[m.feature].path, label: FEATURE_INFO[m.feature].label, icon: FEATURE_INFO[m.feature].icon,
      next: m.state === "next" ? `${m.requirement.label} ${m.requirement.current}/${m.requirement.target}` : undefined,
    })),
  ];
  // 꿈 상점은 지갑이 열리고, 선생님이 간식을 하나 이상 진열했을 때 메뉴에 생긴다
  if (hasShop) items.splice(items.findIndex((i) => i.href === "/s/wallet") + 1, 0, { href: "/s/shop", label: "꿈 상점", icon: "🌙" });
  // 오늘의 게임은 선생님이 게임을 하나 이상 올렸을 때 메뉴에 생긴다(조건을 채우고 게임 시간이 되기 전에는 잠긴 화면)
  if (hasGames) items.push({ href: "/s/game", label: "오늘의 게임", icon: "🎮" });
  items.push({ href: "/s/character", label: "내 캐릭터", icon: "🧑" });
  if (student.jobCode === "banker" && open.has("bank")) items.splice(items.findIndex((i) => i.href === "/s/bank") + 1, 0, { href: "/s/bank-desk", label: "은행원 창구", icon: "🧾" });
  const unseen: Celebration[] = [
    // 나의 역량은 처음부터 열려 있어 축하하지 않는다.
    // 배지 메뉴는 첫 배지와 함께 열리므로, 새 배지가 있으면 배지 축하 하나로 합친다
    ...newUnlocks.filter((f) => f !== "competencies" && (f !== "badges" || !newBadges.length)).map((f) => ({
      key: f, icon: "🧭", eyebrow: `🔓 ${FEATURE_INFO[f].voyage}`, title: `${josa(FEATURE_INFO[f].label, "이", "가")} 열렸어요`, message: FEATURE_INFO[f].unlockMessage, path: FEATURE_INFO[f].path,
    })),
    ...newBadges.map((b) => ({ key: `badge:${b}`, icon: BADGE_INFO[b].icon, eyebrow: "🎖️ 새 배지를 받았어요", title: BADGE_INFO[b].name, message: BADGE_INFO[b].description, path: FEATURE_INFO.badges.path })),
  ];
  const done = progress.basicTasksConfirmed + progress.postingsCompleted;
  const levelUp = hero.level > student.levelSeen ? {
    from: student.levelSeen, to: hero.level,
    message: done ? `업무를 ${done}번 해내고 Lv.${hero.level}에 올랐어요. 정말 멋져요!` : `꿈을 모아 Lv.${hero.level}에 올랐어요. 정말 멋져요!`,
    rank: stageForLevel(hero.level) > stageForLevel(student.levelSeen) ? heroRank(stage).title : null,
    opened: roomItemsBetween(student.levelSeen, hero.level).slice(-4).map((i) => ({ key: i.key, name: i.name, art: <RoomItemThumb item={i.key} slot={i.slot} /> })),
  } : null;
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const streak = attended ? attendanceStreak(attended, voyage.date, addDays(voyage.date, 1 - voyage.rawDay)) : 0;
  return (
    <>
    <PracticeBar voyage={voyage} level={hero.level} />
    <div className="app-shell">
      <aside className="side-nav">
        <div className="side-brand"><b><Icon name="sail" size={22} stroke={2.2} /></b><span>미래탐험대<small>FUTURE ODYSSEY</small></span></div>
        <Link prefetch={false} className="me-card" href="/s" style={{ textDecoration: "none" }}>
          <span className="me-portrait"><Avatar hair={student.avatarHair} background={student.avatarBackground} stage={stage} size={52} /><b>Lv.{hero.level}</b></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong>{student.name}{badge ? <span title={`대표 배지: ${badge.name}`}> {badge.icon}</span> : null}</strong>
            <small>{hero.rank.title} · {student.jobTitle ?? "직업 고르기 전"}</small>
            <span className="me-xp" aria-label={`경험치 ${hero.pct}%`}><i style={{ width: `${hero.pct}%` }} /></span>
          </div>
        </Link>
        <StudentSideNav items={items} />
        <form action={logoutAction} className="side-foot"><button className="btn btn--ghost btn--wide"><Icon name="logout" size={18} /> 로그아웃</button></form>
      </aside>
      <div className="main-col">
        <header className="topbar">
          <span className="voyage-chip"><Icon name="compass" size={18} /> {voyageLabel(voyage)}{voyage.weekend && voyage.phase === "sailing" ? " · 쉬는 날" : ""}</span>
          <div className="topbar-right">
            <span className={`stat-chip stat-chip--fire${streak ? "" : " is-off"}`} title="연속 출석한 날">🔥 <b>{streak}</b><span className="stat-unit">일</span></span>
            {open.has("wallet") ? <Link prefetch={false} className="stat-chip stat-chip--gold" href="/s/wallet" title="지금 가진 현금">💰 <b>{student.cash.toLocaleString("ko-KR")}</b></Link> : null}
            {open.has("bank") ? <Link prefetch={false} className="stat-chip stat-chip--blue" href="/s/bank" title="저축한 돈">🏦 <b>{student.savings.toLocaleString("ko-KR")}</b></Link> : null}
            <Link prefetch={false} className="stat-avatar" href="/s/character" title={`${student.name} · 내 캐릭터`}><Avatar hair={student.avatarHair} background={student.avatarBackground} stage={stage} size={40} /></Link>
            <form action={logoutAction} className="mobile-logout"><button className="btn btn--ghost btn--small" aria-label="로그아웃"><Icon name="logout" size={18} /></button></form>
          </div>
        </header>
        <StudentMain>
          <StudentGroupTabs items={items} />
          {children}
        </StudentMain>
      </div>
      <StudentBottomNav items={items} />
      {/* 고지서는 축하 뒤에 보이도록 먼저 깔아 둔다 */}
      {bills?.rent.state === "due" && !bills.rent.settled ? <RentBill amount={bills.rent.amount} cash={student.cash} week={bills.week} /> : null}
      {/* 레벨업을 먼저 축하하고, 닫으면 그 뒤의 해금·배지 축하가 보인다 */}
      {levelUp ? <LevelUp key={levelUp.to} info={levelUp} hair={student.avatarHair} badgeIcon={badge?.icon ?? null} stage={stage} /> : null}
      {/* 새 해금이 생기면 key가 바뀌어, 앞서 닫았더라도 다시 축하한다 */}
      <UnlockCelebration key={unseen.map((u) => u.key).join()} unlocks={unseen} badges={newBadges} />
    </div>
    </>
  );
}
