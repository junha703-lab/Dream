// 학생 캐릭터(2D SVG). 머리 모양·배경·직업 도구·대표 배지.
import { AVATAR_BACKGROUND, isBackground, isHair, type AvatarHair } from "../../lib/odyssey/world.ts";

const HAIR_COLOR = "#4a3a34";

function Hair({ kind }: { kind: AvatarHair }) {
  // 얼굴은 중심 (80, 78), 반지름 36
  const top = <path d="M44 78 C40 44 60 32 80 32 C102 32 121 45 116 78 C112 64 104 58 94 57 C78 66 58 62 50 62 C47 66 45 71 44 78Z" fill={HAIR_COLOR} />;
  if (kind === "bob") return <>{top}<path d="M44 70 C38 92 41 106 50 110 C53 98 50 84 49 70Z M116 70 C122 92 119 106 110 110 C107 98 110 84 111 70Z" fill={HAIR_COLOR} /></>;
  if (kind === "wave") return <>{top}<path d="M46 66 C34 76 46 86 37 96 C33 106 44 116 52 108 C56 98 48 88 51 74Z M114 66 C126 76 114 86 123 96 C127 106 116 116 108 108 C104 98 112 88 109 74Z" fill={HAIR_COLOR} /></>;
  if (kind === "spiky") return <path d="M44 78 C42 66 44 58 47 53 L40 46 L53 44 L51 32 L65 38 L72 24 L83 35 L97 25 L100 39 L114 36 L110 49 L122 54 L114 61 C116 67 117 72 116 78 C112 66 105 60 95 58 C79 65 60 63 51 62 C47 67 45 72 44 78Z" fill={HAIR_COLOR} />;
  return top;
}

/** 다른 그림 안에 넣을 수 있는 캐릭터(160×200 크기) */
export function AvatarFigure({ hair, icon, badgeIcon }: { hair: string; icon?: string | null; badgeIcon?: string | null }) {
  const kind: AvatarHair = isHair(hair) ? hair : "short";
  return (
    <g>
      <ellipse cx="80" cy="192" rx="40" ry="6" fill="#183b4a" opacity=".12" />
      <rect x="60" y="158" width="16" height="30" rx="8" fill="#37566a" /><rect x="84" y="158" width="16" height="30" rx="8" fill="#37566a" />
      <ellipse cx="66" cy="188" rx="12" ry="6" fill="#fff" stroke="#c9dbe2" /><ellipse cx="94" cy="188" rx="12" ry="6" fill="#fff" stroke="#c9dbe2" />
      <path d="M50 132 C50 116 64 110 80 110 C96 110 110 116 110 132 L113 166 C102 172 58 172 47 166Z" fill="#1f9aa8" />
      <path d="M66 111 L80 126 L94 111 C90 109 70 109 66 111Z" fill="#fff" />
      <path d="M52 122 C40 130 37 144 41 154" stroke="#1f9aa8" strokeWidth="14" strokeLinecap="round" fill="none" />
      <path d="M108 122 C120 130 123 140 121 148" stroke="#1f9aa8" strokeWidth="14" strokeLinecap="round" fill="none" />
      <circle cx="42" cy="158" r="7" fill="#f6cfae" /><circle cx="121" cy="154" r="7" fill="#f6cfae" />
      <circle cx="44" cy="82" r="7" fill="#f2c39f" /><circle cx="116" cy="82" r="7" fill="#f2c39f" />
      <circle cx="80" cy="78" r="36" fill="#f9d7ba" />
      <Hair kind={kind} />
      <ellipse cx="67" cy="82" rx="3.6" ry="4.8" fill="#2b3f4a" /><ellipse cx="93" cy="82" rx="3.6" ry="4.8" fill="#2b3f4a" />
      <circle cx="68" cy="80" r="1.3" fill="#fff" /><circle cx="94" cy="80" r="1.3" fill="#fff" />
      <ellipse cx="58" cy="92" rx="6" ry="3.6" fill="#f4a08c" opacity=".55" /><ellipse cx="102" cy="92" rx="6" ry="3.6" fill="#f4a08c" opacity=".55" />
      <path d="M72 94 Q80 102 88 94" stroke="#a85a48" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {icon ? <text x="128" y="162" fontSize="28" textAnchor="middle">{icon}</text> : null}
      {badgeIcon ? <><circle cx="97" cy="138" r="10" fill="#fff4e0" stroke="#ffb84d" strokeWidth="1.5" /><text x="97" y="142.5" fontSize="12" textAnchor="middle">{badgeIcon}</text></> : null}
    </g>
  );
}

export function Avatar({ hair, background, icon, badgeIcon, size = 120 }: { hair: string; background: string; icon?: string | null; badgeIcon?: string | null; size?: number }) {
  const color = AVATAR_BACKGROUND[isBackground(background) ? background : "sky"].color;
  return (
    <svg className="avatar" width={size} height={size * 1.2} viewBox="0 0 160 200" role="img" aria-label="내 캐릭터">
      <rect width="160" height="200" rx="28" fill={color} />
      <circle cx="128" cy="32" r="14" fill="#fff" opacity=".45" /><circle cx="24" cy="54" r="8" fill="#fff" opacity=".45" />
      <AvatarFigure hair={hair} icon={icon} badgeIcon={badgeIcon} />
    </svg>
  );
}
