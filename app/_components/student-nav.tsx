"use client";
// 학생 메뉴. 기능을 4묶음(일하기·돈·생활·성장)으로 나눠, 아래 탭은 늘 4칸으로 같은 자리에 둔다.
// 묶음 안의 기능은 화면 위쪽 탭으로 오간다. 잠긴 기능은 🔒와 남은 조건만 보여 준다.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type NavItem = { href: string; label: string; icon: string; next?: string };

type Group = { key: string; label: string; short: string; icon: string; tone: string; hrefs: string[] };
const NAV_GROUPS: Group[] = [
  { key: "work", label: "일하기", short: "일하기", icon: "⛵", tone: "sea", hrefs: ["/s", "/s/jobs"] },
  { key: "money", label: "돈 관리", short: "돈", icon: "💰", tone: "sun", hrefs: ["/s/wallet", "/s/bank", "/s/bank-desk"] },
  { key: "life", label: "우리 반 생활", short: "생활", icon: "🏠", tone: "coral", hrefs: ["/s/home", "/s/community"] },
  { key: "me", label: "나의 성장", short: "성장", icon: "🌱", tone: "violet", hrefs: ["/s/growth", "/s/badges", "/s/my-room", "/s/log"] },
];

const groupOf = (path: string) => NAV_GROUPS.find((g) => g.hrefs.includes(path)) ?? NAV_GROUPS[0];
const inGroup = (g: Group, items: NavItem[]) => g.hrefs.map((h) => items.find((i) => i.href === h)).filter((i): i is NavItem => Boolean(i));

/** 넓은 화면: 묶음 제목 아래 기능을 나란히 */
export function StudentSideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="side-groups" aria-label="학생 메뉴">
      {NAV_GROUPS.map((g) => {
        const list = inGroup(g, items);
        if (!list.length) return null;
        return (
          <div key={g.key} className={`side-group tone-${g.tone}`}>
            <p className="side-group-title"><span aria-hidden="true">{g.icon}</span> {g.label}</p>
            {list.map((item) => (
              <Link key={item.href} href={item.href} prefetch={false} className={`nav-link${item.next ? " nav-link--next" : ""}`} aria-current={path === item.href ? "page" : undefined}>
                <span className="nav-icon" aria-hidden="true">{item.next ? "🔒" : item.icon}</span>
                <span className="nav-text">{item.label}{item.next ? <small>{item.next}</small> : null}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

/** 좁은 화면: 아래쪽 4칸 탭. 아직 아무것도 열리지 않은 묶음은 🔒로 두고, 누르면 열리는 조건을 보여 준다. */
export function StudentBottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const current = groupOf(path);
  return (
    <nav className="bottom-nav" aria-label="학생 메뉴">
      {NAV_GROUPS.map((g) => {
        const list = inGroup(g, items);
        const openOne = list.find((i) => !i.next);
        const href = (list.some((i) => i.href === path) ? path : openOne?.href) ?? list[0]?.href ?? g.hrefs[0];
        return (
          <Link key={g.key} href={href} prefetch={false} className={`bottom-tab tone-${g.tone}${openOne ? "" : " bottom-tab--locked"}`} aria-current={current.key === g.key ? "page" : undefined}>
            <span className="bottom-tab-icon" aria-hidden="true">{openOne ? g.icon : "🔒"}</span>
            <span>{g.short}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** 본문. 지금 묶음의 색을 본문 제목·강조색에도 입힌다. */
export function StudentMain({ children }: { children: ReactNode }) {
  const path = usePathname();
  return <main className={`main tone-${groupOf(path).tone}`}>{children}</main>;
}

/** 화면 위쪽: 지금 묶음의 제목과, 묶음 안 기능 사이를 오가는 탭 */
export function StudentGroupTabs({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const g = groupOf(path);
  const list = inGroup(g, items);
  const here = list.find((i) => i.href === path);
  return (
    <div className={`group-head tone-${g.tone}`}>
      <div className="group-title">
        <span className="icon-tile" aria-hidden="true">{here && !here.next ? here.icon : g.icon}</span>
        <div><small>{g.label}</small><h1>{here?.label ?? g.label}</h1></div>
      </div>
      {list.length > 1 ? (
        <nav className="seg-tabs" aria-label={`${g.label} 메뉴`}>
          {list.map((item) => (
            <Link key={item.href} href={item.href} prefetch={false} className={`seg-tab${item.next ? " seg-tab--next" : ""}`} aria-current={path === item.href ? "page" : undefined} title={item.next}>
              <span aria-hidden="true">{item.next ? "🔒" : item.icon}</span>{item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
