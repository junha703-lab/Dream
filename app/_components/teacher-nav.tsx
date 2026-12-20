"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/t", label: "오늘" }, { href: "/t/review", label: "업무 확인" }, { href: "/t/jobs", label: "공고" }, { href: "/t/seats", label: "자리" }, { href: "/t/community", label: "공동체" }, { href: "/t/report", label: "리포트" }, { href: "/t/accounts", label: "학생 계정" }, { href: "/t/settings", label: "학급 설정" },
];

export function TeacherNav({ pending, seatRequests }: { pending: number; seatRequests: number }) {
  const path = usePathname();
  return (
    <nav aria-label="교사 메뉴">
      {ITEMS.map((item) => (
        <Link key={item.href} href={item.href} prefetch={false} className="nav-link" aria-current={(item.href === "/t" ? path === "/t" : path.startsWith(item.href)) ? "page" : undefined}>
          {item.label}{item.href === "/t/review" && pending ? <span className="pill pill--sun">{pending}</span> : null}
          {item.href === "/t/seats" && seatRequests ? <span className="pill pill--sun">{seatRequests}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
