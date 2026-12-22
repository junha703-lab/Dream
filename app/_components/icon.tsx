// 앱 전체에서 쓰는 선 아이콘(24×24, 둥근 선). 이모지 대신 같은 굵기·모양으로 맞춘다.
// 외부 그림을 받지 않고 직접 그린 도형이다.
import type { ReactNode } from "react";

const P: Record<string, ReactNode> = {
  sail: <><path d="M12 3v13" /><path d="M12 4c3.5 2.2 5.5 5.6 6 10h-6" /><path d="M10.5 6.5C8 8.6 6.6 11 6 14h4.5" /><path d="M3 17.5h18l-2.2 3H5.2z" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3" /><rect x="4" y="8" width="16" height="11" rx="2.5" /><path d="M16 13.5h.01" strokeWidth="3" /></>,
  bank: <><path d="M3.5 9.5 12 4l8.5 5.5z" /><path d="M6 10.5v6M10 10.5v6M14 10.5v6M18 10.5v6" /><path d="M4 19.5h16" /></>,
  coins: <><ellipse cx="9" cy="7" rx="5" ry="2.5" /><path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7" /><path d="M10 15.5c.9.6 2.4 1 4 1 2.8 0 5-1.1 5-2.5V10c0-1.2-1.6-2.2-3.8-2.4" /><path d="M10 15.5v3c.9.6 2.4 1 4 1 2.8 0 5-1.1 5-2.5v-3" /></>,
  piggy: <><path d="M5 11.5C5 8.5 8 6 12 6c3.4 0 6 1.7 6.8 4.2H20v3.6h-1.6a6 6 0 0 1-2.4 2.6V19h-2.5v-1.6a9 9 0 0 1-3 0V19H8v-2.6C6.2 15.3 5 13.5 5 11.5Z" /><path d="M10 6.3 9 3.8l3 1.6" /><path d="M15.5 10.5h.01" strokeWidth="3" /></>,
  home: <><path d="M4 11 12 4l8 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5h4v5" /></>,
  chair: <><path d="M7 4h10v8H7z" /><path d="M5.5 12h13v3h-13z" /><path d="M7 15v5M17 15v5" /></>,
  heart: <><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" /></>,
  sprout: <><path d="M12 21v-9" /><path d="M12 12C12 8 9.5 5.5 5 5.5c0 4 2.5 6.5 7 6.5Z" /><path d="M12 14c0-3.6 2.2-6 6.5-6 0 3.6-2.4 6-6.5 6Z" /></>,
  radar: <><path d="M12 3.5 19.5 8v8L12 20.5 4.5 16V8z" /><path d="m12 8 3.5 2.2-1 4.6L12 17l-3.2-3-.8-3.8z" /></>,
  medal: <><path d="M8 3h8l-2 6h-4z" /><circle cx="12" cy="15" r="5.5" /><path d="m12 12.3.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z" /></>,
  sofa: <><path d="M6 10V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" /><path d="M4 11a2 2 0 0 1 2 2v1h12v-1a2 2 0 1 1 2 2v3H4v-3a2 2 0 0 1 0-4Z" /><path d="M6 18v2M18 18v2" /></>,
  book: <><path d="M5 4.5h10.5A3.5 3.5 0 0 1 19 8v11.5H8.5A3.5 3.5 0 0 1 5 16z" /><path d="M5 16a3 3 0 0 1 3-3h11" /><path d="M9 8h6" /></>,
  receipt: <><path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  photo: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="8.8" cy="9.6" r="1.6" /><path d="m4.5 17 4.8-4.6 3.4 3 3-2.6 4.3 3.9" /></>,
  camera: <><path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.4-2h5.2l1.4 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="12.6" r="3.6" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  pencil: <><path d="M15.5 4.5 19.5 8.5 9 19H5v-4z" /><path d="m13 7 4 4" /></>,
  bulb: <><path d="M9 17.5h6" /><path d="M10 20.5h4" /><path d="M8.5 14.5C6.9 13.4 6 11.7 6 9.8a6 6 0 0 1 12 0c0 1.9-.9 3.6-2.5 4.7V15H8.5z" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /><path d="M12 15v2" /></>,
  hands: <><path d="M7 11h2.5a2 2 0 0 1 2 2" /><path d="M3 10h4v9H3z" /><path d="M7 17.5l5.5 1.8 7.5-3.3a1.6 1.6 0 0 0-1.3-2.9L14 14.6" /><path d="M11.5 13h3a1.5 1.5 0 0 0 0-3H12" /><path d="M15.5 7.5c0-1.3 1-2.2 2.1-2.2 1.2 0 2.1.9 2.1 2.2 0 1.8-2.1 3-2.1 3s-2.1-1.2-2.1-3Z" /></>,
  users: <><circle cx="9" cy="8.5" r="3.5" /><path d="M3 20a6 6 0 0 1 12 0" /><path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6" /><path d="M17.5 14.4A6 6 0 0 1 21 20" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></>,
  chart: <><path d="M4 20h16" /><path d="M7 16.5V11M12 16.5V6.5M17 16.5v-3.5" /></>,
  ticket: <><path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z" /><path d="M14 6v12" strokeDasharray="2 2" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  bolt: <><path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12z" /></>,
  clipboard: <><rect x="5" y="4.5" width="14" height="16" rx="2.5" /><path d="M9 3h6v3H9z" /><path d="m9 13 2 2 4-4" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M4 9.5h16M8.5 3v4M15.5 3v4" /></>,
  logout: <><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></>,
  inbox: <><path d="M4 13.5 6.5 5h11l2.5 8.5V19H4z" /><path d="M4 13.5h4.5l1 2h5l1-2H20" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  arrow: <><path d="m9 5 7 7-7 7" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6" /></>,
  bundle: <><path d="M5 19.5c-1.6-3.6.2-7.6 4-8.7h6c3.8 1.1 5.6 5.1 4 8.7-.6 1-2.6 1.5-7 1.5s-6.4-.5-7-1.5Z" /><path d="M9.5 10.8c.7-1 1.5-1.6 2.5-1.6s1.8.6 2.5 1.6" /><path d="M11.4 9.3C10 7.8 8.4 6.4 7 5.8c.4 1.6 1.8 3.3 3.4 4.2M12.6 9.3c1.4-1.5 3-2.9 4.4-3.5-.4 1.6-1.8 3.3-3.4 4.2" /><path d="m12 13.6.7 1.3 1.4.2-1 1 .2 1.4-1.3-.7-1.3.7.2-1.4-1-1 1.4-.2z" /></>,
  store: <><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5c0 1.4 1.1 2.5 2.7 2.5s2.6-1.1 2.6-2.5c0 1.4 1.1 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1 2.5 2.6 2.5S20 10.9 20 9.5" /><path d="M5.5 12v8h13v-8" /><path d="M10 20v-4.5h4V20" /></>,
  game: <><path d="M7.5 7.5h9a5 5 0 0 1 4.9 6l-.6 3a2.6 2.6 0 0 1-4.5 1.2L14.8 16H9.2l-1.5 1.7a2.6 2.6 0 0 1-4.5-1.2l-.6-3a5 5 0 0 1 4.9-6Z" /><path d="M8 10.2v3.6M6.2 12h3.6M15 11h.01M17.5 13h.01" /></>,
  sparkle: <><path d="M12 3.5 13.8 9 19.5 10.8 13.8 12.6 12 18.5 10.2 12.6 4.5 10.8 10.2 9z" /><path d="M18.5 3.5v3M17 5h3" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 22, stroke = 2, className, label }: { name: string; size?: number; stroke?: number; className?: string; label?: string }) {
  const body = P[name] ?? P.sparkle;
  return (
    <svg className={`ico${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      {body}
    </svg>
  );
}

/** 학생 기능 주소 → 아이콘 */
export const ROUTE_ICON: Record<string, IconName> = {
  "/s": "sail", "/s/jobs": "compass", "/s/game": "game", "/s/wallet": "wallet", "/s/shop": "bundle", "/s/bank": "bank", "/s/bank-desk": "receipt",
  "/s/home": "home", "/s/community": "hands", "/s/growth": "radar", "/s/badges": "medal", "/s/my-room": "sofa", "/s/log": "book", "/s/character": "user",
};
