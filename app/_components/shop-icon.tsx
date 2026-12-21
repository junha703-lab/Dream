// 꿈 상점 상품 그림. 초콜릿·사탕·젤리·특식 과자는 직접 그린 SVG, 나머지는 이모지로 보여 준다.
// 그림 열쇠(art:…)와 글자 대신 쓸 이모지는 lib/odyssey/shop.ts의 SHOP_ART에 있다.
import { isArtIcon, SHOP_ART } from "@/lib/odyssey/shop.ts";

const ART: Record<string, React.ReactNode> = {
  // 초콜릿: 금박 포장지에서 반쯤 나온 칸 초콜릿
  "art:choco": <>
    <path d="M14 30 36 8l20 20-22 22Z" fill="#7a4524" />
    <path d="M16 30 36 10l18 18-20 20Z" fill="#8f5530" />
    <path d="M25 21l9 9M30 16l9 9M35 11l9 9M21 25l9 9" stroke="#5e331a" strokeWidth="2" strokeLinecap="round" />
    <path d="M23 31l13-13M28 36l13-13M33 41l13-13" stroke="#5e331a" strokeWidth="2" strokeLinecap="round" />
    <path d="M8 36 28 56l10-10L18 26Z" fill="#ffcc1f" />
    <path d="M8 36l10-10 4 4-10 10Z" fill="#ffe27a" />
    <path d="M14 42l10-10M19 47l10-10" stroke="#e09a00" strokeWidth="2" strokeLinecap="round" />
    <path d="M30 22l5-5" stroke="#b47a4e" strokeWidth="2.4" strokeLinecap="round" />
  </>,
  // 사탕: 줄무늬 동그란 사탕과 양쪽으로 꼰 포장지
  "art:candy": <>
    <path d="M18 32 4 22c-1 4 0 8 2 10-2 2-3 6-2 10Z" fill="#ff8fb3" />
    <path d="M46 32l14-10c1 4 0 8-2 10 2 2 3 6 2 10Z" fill="#ff8fb3" />
    <path d="M6 26l9 4M6 38l9-4M58 26l-9 4M58 38l-9-4" stroke="#ff5d8f" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="32" cy="32" r="15" fill="#fff" />
    <path d="M20 23c8 2 14 8 16 23M27 18c7 4 12 12 13 27M18 31c6 1 11 6 13 15M35 17c5 5 8 12 8 22" stroke="#ff5d5d" strokeWidth="4" strokeLinecap="round" fill="none" />
    <circle cx="32" cy="32" r="15" fill="none" stroke="#ff8fb3" strokeWidth="2" />
    <path d="M24 24a10 10 0 0 1 6-4" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".9" />
  </>,
  // 젤리: 말랑말랑 곰 젤리 두 마리(초록·빨강), 반짝이는 윤기
  "art:jelly": <>
    <g transform="translate(-6 4) rotate(-10 22 34)">
      <circle cx="15" cy="17" r="4" fill="#ff6b6b" /><circle cx="29" cy="17" r="4" fill="#ff6b6b" />
      <circle cx="22" cy="23" r="9" fill="#ff6b6b" />
      <ellipse cx="22" cy="40" rx="11" ry="12" fill="#ff6b6b" />
      <circle cx="12" cy="34" r="4" fill="#ff6b6b" /><circle cx="32" cy="34" r="4" fill="#ff6b6b" />
      <circle cx="15" cy="50" r="4.5" fill="#ff6b6b" /><circle cx="29" cy="50" r="4.5" fill="#ff6b6b" />
      <circle cx="19" cy="22" r="1.4" fill="#b83232" /><circle cx="25" cy="22" r="1.4" fill="#b83232" />
      <path d="M16 18a7 7 0 0 1 5-3M17 34c1-3 3-5 6-6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".75" fill="none" />
    </g>
    <g transform="translate(18 6) rotate(10 22 34)">
      <circle cx="15" cy="17" r="4" fill="#4cc419" /><circle cx="29" cy="17" r="4" fill="#4cc419" />
      <circle cx="22" cy="23" r="9" fill="#4cc419" />
      <ellipse cx="22" cy="40" rx="11" ry="12" fill="#4cc419" />
      <circle cx="12" cy="34" r="4" fill="#4cc419" /><circle cx="32" cy="34" r="4" fill="#4cc419" />
      <circle cx="15" cy="50" r="4.5" fill="#4cc419" /><circle cx="29" cy="50" r="4.5" fill="#4cc419" />
      <circle cx="19" cy="22" r="1.4" fill="#2a7a08" /><circle cx="25" cy="22" r="1.4" fill="#2a7a08" />
      <path d="M16 18a7 7 0 0 1 5-3M17 34c1-3 3-5 6-6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".75" fill="none" />
    </g>
  </>,
  // 특식 과자: 위아래를 집은 과자 봉지, 별 딱지와 "특식" 글씨
  "art:snack": <>
    <path d="M14 10h36l-2 4 2 4H14l2-4Z" fill="#e09a00" />
    <path d="M14 18h36c2 10 2 26 0 36H14c-2-10-2-26 0-36Z" fill="#ffcc1f" />
    <path d="M14 54h36l-2 4 2 4H14l2-4Z" fill="#e09a00" />
    <path d="M18 12v4M24 12v4M30 12v4M36 12v4M42 12v4M18 56v4M24 56v4M30 56v4M36 56v4M42 56v4" stroke="#b97d00" strokeWidth="1.4" />
    <path d="M19 22c-1 8-1 22 0 30" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" fill="none" />
    <circle cx="32" cy="33" r="11" fill="#1b2475" />
    <path d="m32 25 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z" fill="#ffd84d" />
    <rect x="21" y="46" width="22" height="6" rx="3" fill="#ff5d5d" />
    <text x="32" y="51" textAnchor="middle" fontSize="5.5" fontWeight="900" fill="#fff" fontFamily="sans-serif">특식</text>
  </>,
};

/** 상품 그림 하나. size는 픽셀(정사각형) */
export function ShopIcon({ icon, size = 48, className }: { icon: string; size?: number; className?: string }) {
  if (isArtIcon(icon) && ART[icon]) {
    return (
      <svg className={`shop-art${className ? ` ${className}` : ""}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={SHOP_ART[icon]?.label ?? "상품 그림"} focusable="false">
        {ART[icon]}
      </svg>
    );
  }
  return <span className={className} style={{ fontSize: size * 0.86, lineHeight: 1 }} aria-hidden="true">{icon}</span>;
}
