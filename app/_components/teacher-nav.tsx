"use client";
// 교사 메뉴. 넓은 화면은 왼쪽 세로 메뉴(묶음 제목·아이콘·처리할 건수), 좁은 화면은 위쪽 가로 탭.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon.tsx";
import { LinkPending } from "./link-pending.tsx";

const GROUPS = [
  { title: "오늘", items: [{ href: "/t", label: "오늘 할 일", icon: "clipboard" }, { href: "/t/review", label: "업무 확인", icon: "check" }] },
  { title: "학급 운영", items: [{ href: "/t/jobs", label: "일자리 공고", icon: "compass" }, { href: "/t/seats", label: "집·자리", icon: "chair" }, { href: "/t/conduct", label: "생활 규칙", icon: "hands" }, { href: "/t/community", label: "공동체기금", icon: "hands" }, { href: "/t/shop", label: "꿈 상점", icon: "bundle" }, { href: "/t/game", label: "오늘의 게임", icon: "game" }] },
  { title: "살펴보기", items: [{ href: "/t/portfolio", label: "포트폴리오", icon: "photo" }, { href: "/t/tasks", label: "직업별 업무", icon: "target" }, { href: "/t/report", label: "진행 리포트", icon: "chart" }] },
  { title: "관리", items: [{ href: "/t/accounts", label: "학생 계정", icon: "users" }, { href: "/t/rent", label: "주거비 걷기", icon: "receipt" }, { href: "/t/settings", label: "학급 설정", icon: "gear" }] },
];

export function TeacherNav({ pending, seatRequests, variant }: { pending: number; seatRequests: number; variant: "side" | "top" }) {
  const path = usePathname();
  const count = (href: string) => (href === "/t/review" ? pending : href === "/t/seats" ? seatRequests : 0);
  const link = (item: { href: string; label: string; icon: string }) => {
    const n = count(item.href);
    return (
      <Link key={item.href} href={item.href} prefetch={false} className="nav-link" aria-current={(item.href === "/t" ? path === "/t" : path.startsWith(item.href)) ? "page" : undefined}>
        <span className="nav-icon"><Icon name={item.icon} size={19} /></span>
        <span className="nav-text">{item.label}</span>
        {n ? <span className="count-badge" aria-label={`${n}건 기다림`}>{n}</span> : null}
        <LinkPending />
      </Link>
    );
  };
  if (variant === "top") return <nav className="teacher-tabs" aria-label="교사 메뉴">{GROUPS.flatMap((g) => g.items).map(link)}</nav>;
  return (
    <nav className="side-groups" aria-label="교사 메뉴">
      {GROUPS.map((g) => (
        <div key={g.title} className="side-group tone-sea">
          <p className="side-group-title">{g.title}</p>
          {g.items.map(link)}
        </div>
      ))}
    </nav>
  );
}
