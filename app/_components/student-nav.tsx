"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: string; next?: string };

export function StudentNav({ items, variant }: { items: NavItem[]; variant: "side" | "bottom" }) {
  const path = usePathname();
  return (
    <>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={`nav-link${item.next ? " nav-link--next" : ""}`} aria-current={path === item.href ? "page" : undefined} prefetch={false}>
          <span className="nav-icon" aria-hidden="true">{item.next ? "🔒" : item.icon}</span>
          <span>{item.label}{item.next && variant === "side" ? <small>{item.next}</small> : null}</span>
        </Link>
      ))}
    </>
  );
}
