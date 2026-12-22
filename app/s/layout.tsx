import type { ReactNode } from "react";
import { studentGate } from "@/lib/server/session.ts";
import { unseenUnlocks } from "@/lib/server/services/progress.ts";
import { menuFor, growthStage } from "@/lib/odyssey/unlocks.ts";
import { heroSheet } from "@/lib/server/services/hero.ts";
import { Avatar } from "../_components/avatar.tsx";
import { FEATURE_INFO, josa } from "@/lib/odyssey/config.ts";
import { BADGE_INFO, badgeFor } from "@/lib/odyssey/badges.ts";
import { unseenBadges } from "@/lib/server/services/growth.ts";
import { addDays, voyageLabel } from "@/lib/odyssey/calendar.ts";
import { attendedDates } from "@/lib/server/services/attendance.ts";
import { attendanceStreak } from "@/lib/odyssey/streak.ts";
import { shopHasItems } from "@/lib/server/services/shop.ts";
import { classHasGames } from "@/lib/server/services/game.ts";
import { logoutAction } from "../actions.ts";
import { StudentBottomNav, StudentGroupTabs, StudentMain, StudentSideNav, type NavItem } from "../_components/student-nav.tsx";
import { UnlockCelebration, type Celebration } from "../_components/unlock-celebration.tsx";
import { Icon } from "../_components/icon.tsx";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const { db, student, voyage, open, progress } = await studentGate();
  const menu = menuFor(open, progress);
  const items: NavItem[] = [
    { href: "/s", label: "오늘의 항해", icon: "⛵" },
    ...menu.map((m) => ({
      href: FEATURE_INFO[m.feature].path, label: FEATURE_INFO[m.feature].label, icon: FEATURE_INFO[m.feature].icon,
      next: m.state === "next" ? `${m.requirement.label} ${m.requirement.current}/${m.requirement.target}` : undefined,
    })),
  ];
  // 꿈 상점은 지갑이 열리고, 선생님이 간식을 하나 이상 진열했을 때 메뉴에 생긴다
  if (open.has("wallet") && (await shopHasItems(db, student.classId))) items.splice(items.findIndex((i) => i.href === "/s/wallet") + 1, 0, { href: "/s/shop", label: "꿈 상점", icon: "🌙" });
  // 오늘의 게임은 선생님이 게임을 하나 이상 올렸을 때 메뉴에 생긴다(업무를 확인받기 전에는 잠긴 화면)
  if (await classHasGames(db, student.classId)) items.push({ href: "/s/game", label: "오늘의 게임", icon: "🎮" });
  items.push({ href: "/s/character", label: "내 캐릭터", icon: "🧑" });
  if (student.jobCode === "banker" && open.has("bank")) items.splice(items.findIndex((i) => i.href === "/s/bank") + 1, 0, { href: "/s/bank-desk", label: "은행원 창구", icon: "🧾" });
  const newBadges = open.has("badges") ? await unseenBadges(db, student.id) : [];
  const unseen: Celebration[] = [
    // 배지 메뉴는 첫 배지와 함께 열리므로, 새 배지가 있으면 배지 축하 하나로 합친다
    ...(await unseenUnlocks(db, student.id)).filter((f) => f !== "badges" || !newBadges.length).map((f) => ({
      key: f, icon: "🧭", eyebrow: `🔓 ${FEATURE_INFO[f].voyage}`, title: `${josa(FEATURE_INFO[f].label, "이", "가")} 열렸어요`, message: FEATURE_INFO[f].unlockMessage, path: FEATURE_INFO[f].path,
    })),
    ...newBadges.map((b) => ({ key: `badge:${b}`, icon: BADGE_INFO[b].icon, eyebrow: "🎖️ 새 배지를 받았어요", title: BADGE_INFO[b].name, message: BADGE_INFO[b].description, path: FEATURE_INFO.badges.path })),
  ];
  const badge = open.has("badges") ? badgeFor(student.displayedBadgeKey) : null;
  const stage = student.stageOverride ?? growthStage(open, progress.donations, progress.badgesEarned);
  const hero = await heroSheet(db, student.id, stage, progress);
  const streak = voyage.rawDay >= 1 ? attendanceStreak(await attendedDates(db, student.id), voyage.date, addDays(voyage.date, 1 - voyage.rawDay)) : 0;
  return (
    <div className="app-shell">
      <aside className="side-nav">
        <div className="side-brand"><b><Icon name="sail" size={22} stroke={2.2} /></b><span>미래탐험대<small>FUTURE ODYSSEY</small></span></div>
        <a className="me-card" href="/s" style={{ textDecoration: "none" }}>
          <span className="me-portrait"><Avatar hair={student.avatarHair} background={student.avatarBackground} stage={stage} size={52} /><b>Lv.{hero.level}</b></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong>{student.name}{badge ? <span title={`대표 배지: ${badge.name}`}> {badge.icon}</span> : null}</strong>
            <small>{hero.rank.title} · {student.jobTitle ?? "직업 고르기 전"}</small>
            <span className="me-xp" aria-label={`경험치 ${hero.pct}%`}><i style={{ width: `${hero.pct}%` }} /></span>
          </div>
        </a>
        <StudentSideNav items={items} />
        <form action={logoutAction} className="side-foot"><button className="btn btn--ghost btn--wide"><Icon name="logout" size={18} /> 로그아웃</button></form>
      </aside>
      <div className="main-col">
        <header className="topbar">
          <span className="voyage-chip"><Icon name="compass" size={18} /> {voyageLabel(voyage)}{voyage.weekend && voyage.phase === "sailing" ? " · 정박일" : ""}</span>
          <div className="topbar-right">
            <span className={`stat-chip stat-chip--fire${streak ? "" : " is-off"}`} title="연속 출석한 날">🔥 <b>{streak}</b><span className="stat-unit">일</span></span>
            {open.has("wallet") ? <a className="stat-chip stat-chip--gold" href="/s/wallet" title="지금 가진 현금">💰 <b>{student.cash.toLocaleString("ko-KR")}</b></a> : null}
            {open.has("bank") ? <a className="stat-chip stat-chip--blue" href="/s/bank" title="저축한 돈">🏦 <b>{student.savings.toLocaleString("ko-KR")}</b></a> : null}
            <a className="stat-avatar" href="/s/character" title={`${student.name} · 내 캐릭터`}><Avatar hair={student.avatarHair} background={student.avatarBackground} stage={stage} size={40} /></a>
            <form action={logoutAction} className="mobile-logout"><button className="btn btn--ghost btn--small" aria-label="로그아웃"><Icon name="logout" size={18} /></button></form>
          </div>
        </header>
        <StudentMain>
          <StudentGroupTabs items={items} />
          {children}
        </StudentMain>
      </div>
      <StudentBottomNav items={items} />
      {/* 새 해금이 생기면 key가 바뀌어, 앞서 닫았더라도 다시 축하한다 */}
      <UnlockCelebration key={unseen.map((u) => u.key).join()} unlocks={unseen} badges={newBadges} />
    </div>
  );
}
