import type { ReactNode } from "react";
import { studentGate } from "@/lib/server/session.ts";
import { unseenUnlocks } from "@/lib/server/services/progress.ts";
import { menuFor, stageName, growthStage } from "@/lib/odyssey/unlocks.ts";
import { FEATURE_INFO, won } from "@/lib/odyssey/config.ts";
import { voyageLabel } from "@/lib/odyssey/calendar.ts";
import { logoutAction } from "../actions.ts";
import { StudentNav, type NavItem } from "../_components/student-nav.tsx";
import { UnlockCelebration } from "../_components/unlock-celebration.tsx";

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
  if (student.jobCode === "banker" && open.has("bank")) items.splice(items.findIndex((i) => i.href === "/s/bank") + 1, 0, { href: "/s/bank-desk", label: "은행원 창구", icon: "🧾" });
  const unseen = (await unseenUnlocks(db, student.id)).map((f) => ({ feature: f, label: FEATURE_INFO[f].label, voyage: FEATURE_INFO[f].voyage, message: FEATURE_INFO[f].unlockMessage, path: FEATURE_INFO[f].path }));
  const stage = student.stageOverride ?? growthStage(open, progress.donations);
  return (
    <div className="app-shell">
      <aside className="side-nav" aria-label="학생 메뉴">
        <div className="side-brand"><b>F</b>FUTURE ODYSSEY</div>
        <StudentNav items={items} variant="side" />
        <div className="side-foot">
          <div className="card" style={{ padding: 14 }}>
            <strong>{student.name}</strong>
            <p className="muted">{student.jobIcon} {student.jobTitle} · {stageName(stage)}</p>
            {open.has("wallet") ? <p className="money" style={{ marginTop: 6 }}>{won(student.cash)}</p> : null}
          </div>
          <form action={logoutAction}><button className="btn btn--ghost btn--wide">로그아웃</button></form>
        </div>
      </aside>
      <div>
        <main className="main">
          <div className="topbar">
            <span className="voyage-chip">🧭 {voyageLabel(voyage)}{voyage.weekend && voyage.phase === "sailing" ? " · 정박일" : ""}</span>
            <form action={logoutAction} className="mobile-logout"><button className="btn btn--ghost btn--small">로그아웃</button></form>
          </div>
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="학생 메뉴"><StudentNav items={items.filter((i) => !i.next)} variant="bottom" /></nav>
      {/* 새 해금이 생기면 key가 바뀌어, 앞서 닫았더라도 다시 축하한다 */}
      <UnlockCelebration key={unseen.map((u) => u.feature).join()} unlocks={unseen} />
    </div>
  );
}
