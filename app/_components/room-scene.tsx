// 마이룸 그림(2D SVG). 자리(slot)마다 고른 소품을 그린다.
import type { RoomItemKey, RoomSlot } from "../../lib/odyssey/world.ts";
import { AvatarFigure } from "./avatar.tsx";

export function RoomScene({ look, hair, badgeIcon, label, stage = 1 }: { look: Partial<Record<RoomSlot, RoomItemKey>>; hair: string; badgeIcon: string | null; label: string; stage?: number }) {
  const nature = look.wall === "wall_nature";
  return (
    <svg className="room-scene" viewBox="0 0 640 420" role="img" aria-label={label}>
      {/* 벽 */}
      <rect width="640" height="420" fill={nature ? "#d5ebd3" : "#fdf3e3"} />
      {nature
        ? [40, 150, 265, 470, 590].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? 70 : 130})`} fill="#a9d3a8"><path d="M0 34 C-18 20 -16 -4 0 -18 C16 -4 18 20 0 34Z" /><path d="M0 46 V0" stroke="#86b888" strokeWidth="2.5" /></g>)
        : [80, 160, 240, 400, 480, 560].map((x) => <rect key={x} x={x} width="14" height="290" fill="#fbe8cd" />)}
      {/* 바닥 */}
      <rect y="290" width="640" height="130" fill="#e6c49c" />
      {[322, 354, 386].map((y) => <path key={y} d={`M0 ${y} H640`} stroke="#d6b086" strokeWidth="2" />)}
      <rect y="284" width="640" height="10" fill="#fffaf2" />
      {look.floor === "rug" ? <g><ellipse cx="290" cy="368" rx="170" ry="36" fill="#b9a4e6" /><ellipse cx="290" cy="368" rx="138" ry="27" fill="#d3c5f2" /><ellipse cx="290" cy="368" rx="96" ry="17" fill="#ece5fb" /></g> : null}
      {/* 바다가 보이는 창 */}
      <g>
        <rect x="226" y="46" width="168" height="128" rx="14" fill="#fff" />
        <rect x="236" y="56" width="148" height="108" rx="8" fill="#bfe6f7" />
        <circle cx="350" cy="84" r="13" fill="#ffd879" />
        <path d="M236 128 Q255 120 273 128 T310 128 T347 128 T384 128 V156 Q384 164 376 164 H244 Q236 164 236 156Z" fill="#4fb9c9" />
        <g transform="translate(-30 8)"><path d="M284 122 h34 l-7 12 h-20Z" fill="#b5754a" /><path d="M301 88 V122" stroke="#8a6a52" strokeWidth="2.5" /><path d="M304 90 L320 117 H304Z M298 96 L286 117 H298Z" fill="#fff" /></g>
        <path d="M310 56 V164 M236 110 H384" stroke="#fff" strokeWidth="5" />
      </g>
      {/* 큰 가구 */}
      {look.large === "bookshelf" ? (
        <g transform="translate(28 118)">
          <rect width="126" height="188" rx="8" fill="#b98355" /><rect x="9" y="10" width="108" height="50" fill="#8f623d" /><rect x="9" y="69" width="108" height="50" fill="#8f623d" /><rect x="9" y="128" width="108" height="50" fill="#8f623d" />
          {["#e8684a", "#ffb84d", "#2f9e6e", "#1f9aa8", "#8b6cc7", "#f0a6a0"].map((c, i) => <g key={c} fill={c}><rect x={14 + i * 16} y={20 + (i % 3) * 4} width="13" height={40 - (i % 3) * 4} rx="2" /><rect x={14 + ((i * 2) % 6) * 16} y={79 + (i % 2) * 6} width="13" height={40 - (i % 2) * 6} rx="2" /></g>)}
          <circle cx="36" cy="162" r="15" fill="#6fc3e8" /><path d="M26 158 q8 -8 12 0 t10 4" stroke="#2f9e6e" strokeWidth="5" fill="none" /><rect x="66" y="146" width="42" height="32" rx="4" fill="#f3d9a6" />
        </g>
      ) : look.large === "maker_shelf" ? (
        <g transform="translate(28 118)">
          <rect width="126" height="94" rx="10" fill="#f2cf8d" /><text x="32" y="46" fontSize="30" textAnchor="middle">🔧</text><text x="66" y="46" fontSize="30" textAnchor="middle">✂️</text><text x="99" y="46" fontSize="30" textAnchor="middle">📐</text><text x="63" y="80" fontSize="18" fontWeight="900" textAnchor="middle" fill="#8a5b1c">MAKE!</text>
          <rect x="6" y="112" width="114" height="76" rx="10" fill="#e8684a" /><rect x="6" y="134" width="114" height="8" fill="#c9523a" /><rect x="50" y="128" width="26" height="20" rx="4" fill="#ffd879" /><path d="M42 112 v-8 q0 -8 8 -8 h26 q8 0 8 8 v8" fill="none" stroke="#c9523a" strokeWidth="6" />
        </g>
      ) : null}
      {/* 책상 */}
      <g transform="translate(420 226)">
        <rect x="14" y="50" width="14" height="80" fill="#a8744a" /><rect x="162" y="50" width="14" height="80" fill="#a8744a" />
        <rect y="38" width="190" height="16" rx="6" fill={look.desk === "digital_desk" ? "#e9eef2" : "#c98f60"} />
        {look.desk === "digital_desk" ? (
          <g><rect x="52" y="-32" width="92" height="58" rx="8" fill="#37566a" /><rect x="58" y="-26" width="80" height="46" rx="4" fill="#7fe0dd" /><path d="M68 8 l14 -16 l12 10 l18 -20" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="92" y="26" width="12" height="12" fill="#37566a" /><rect x="22" y="31" width="44" height="7" rx="3" fill="#9db4c0" /></g>
        ) : (
          <g><rect x="30" y="28" width="56" height="10" rx="2" fill="#fff" stroke="#d9e2e6" /><path d="M58 28 v10" stroke="#d9e2e6" /><rect x="126" y="10" width="22" height="28" rx="4" fill="#6fc3e8" /><path d="M131 12 l-4 -20 M138 12 v-24 M144 12 l5 -18" stroke="#ffb84d" strokeWidth="4" strokeLinecap="round" /></g>
        )}
      </g>
      {/* 의자 */}
      {look.chair === "chair_reading" ? (
        <g transform="translate(462 296)"><rect x="4" y="76" width="10" height="20" fill="#7b5a44" /><rect x="84" y="76" width="10" height="20" fill="#7b5a44" /><rect x="6" width="86" height="70" rx="22" fill="#f0a58f" /><rect y="46" width="98" height="38" rx="16" fill="#e8846b" /><rect x="30" y="34" width="38" height="20" rx="3" fill="#fff" /><path d="M49 34 v20" stroke="#d9c9c0" strokeWidth="2" /></g>
      ) : (
        <g transform="translate(482 336)"><path d="M14 12 l-6 44 M46 12 l6 44" stroke="#a8744a" strokeWidth="7" strokeLinecap="round" /><ellipse cx="30" cy="10" rx="30" ry="10" fill="#ffcf7d" /></g>
      )}
      {look.decor === "plant" ? (
        <g transform="translate(176 236)"><path d="M28 62 C6 48 -2 22 10 6 C26 18 30 40 28 62Z" fill="#4fae78" /><path d="M28 62 C50 48 58 22 46 6 C30 18 26 40 28 62Z" fill="#3f9867" /><path d="M28 62 C20 36 22 8 28 -8 C34 8 36 36 28 62Z" fill="#69c28f" /><path d="M6 60 H50 L44 98 H12Z" fill="#e58b62" /><circle cx="21" cy="76" r="2" fill="#7b3f27" /><circle cx="35" cy="76" r="2" fill="#7b3f27" /><path d="M23 83 q5 5 10 0" stroke="#7b3f27" strokeWidth="2" fill="none" /></g>
      ) : null}
      <g transform="translate(222 190) scale(.92)"><AvatarFigure hair={hair} badgeIcon={badgeIcon} stage={stage} /></g>
    </svg>
  );
}
