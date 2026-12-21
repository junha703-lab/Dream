// 학생 캐릭터(2D SVG). 성장단계가 오를수록 장비가 하나씩 더해진다.
// 1 기본 옷 → 2 가죽 허리띠 → 3 탐험가 코트·가방끈 → 4 나침반 견장 → 5 개척자 망토 → 6 선장 모자·금장식
import { AVATAR_BACKGROUND, isBackground, isHair, type AvatarHair } from "../../lib/odyssey/world.ts";
import { heroRank, type HeroTier } from "../../lib/odyssey/hero.ts";

const HAIR_COLOR = "#3a2c28";
const SKIN = "#f2cdb0";
const SKIN_SHADE = "#e3b394";
export const TIER_COLOR: Record<HeroTier, string> = { bronze: "#c98b52", silver: "#aebdca", gold: "#e3b23c", legend: "#b48cff" };

function Hair({ kind }: { kind: AvatarHair }) {
  // 얼굴 중심 (80, 78), 반지름 36 기준으로 그린 뒤 머리 묶음째 줄인다
  const top = <path d="M44 78 C40 44 60 32 80 32 C102 32 121 45 116 78 C112 64 104 58 94 57 C78 66 58 62 50 62 C47 66 45 71 44 78Z" fill={HAIR_COLOR} />;
  if (kind === "bob") return <>{top}<path d="M44 70 C38 92 41 106 50 110 C53 98 50 84 49 70Z M116 70 C122 92 119 106 110 110 C107 98 110 84 111 70Z" fill={HAIR_COLOR} /></>;
  if (kind === "wave") return <>{top}<path d="M46 66 C34 76 46 86 37 96 C33 106 44 116 52 108 C56 98 48 88 51 74Z M114 66 C126 76 114 86 123 96 C127 106 116 116 108 108 C104 98 112 88 109 74Z" fill={HAIR_COLOR} /></>;
  if (kind === "spiky") return <path d="M44 78 C42 66 44 58 47 53 L40 46 L53 44 L51 32 L65 38 L72 24 L83 35 L97 25 L100 39 L114 36 L110 49 L122 54 L114 61 C116 67 117 72 116 78 C112 66 105 60 95 58 C79 65 60 63 51 62 C47 67 45 72 44 78Z" fill={HAIR_COLOR} />;
  return top;
}

/** 다른 그림 안에 넣을 수 있는 캐릭터(160×200 크기) */
export function AvatarFigure({ hair, icon, badgeIcon, stage = 1 }: { hair: string; icon?: string | null; badgeIcon?: string | null; stage?: number }) {
  const kind: AvatarHair = isHair(hair) ? hair : "short";
  const tier = TIER_COLOR[heroRank(stage).tier];
  const coat = stage >= 3;
  const trim = stage >= 6 ? "#e3b23c" : coat ? "#d9c7a3" : "transparent";
  const shirt = "#e9eef2";
  const tunic = "#2f6f86";
  const coatColor = stage >= 6 ? "#1c2f4f" : "#22566a";
  const sleeve = coat ? coatColor : tunic;
  return (
    <g>
      <ellipse cx="80" cy="191" rx="38" ry="5.5" fill="#000" opacity=".22" />
      {/* 5단계: 망토(몸 뒤) */}
      {stage >= 5 ? <path d="M58 114 C46 140 40 168 34 188 C58 194 102 194 126 188 C120 168 114 140 102 114Z" fill="#8c2f45" /> : null}
      {stage >= 5 ? <path d="M64 120 C56 146 52 170 50 186 C66 190 94 190 110 186 C108 170 104 146 96 120Z" fill="#6e2236" /> : null}
      {/* 다리·신발 */}
      <rect x="63" y="154" width="15" height="30" rx="6" fill="#2a3644" />
      <rect x="82" y="154" width="15" height="30" rx="6" fill="#2a3644" />
      <path d="M60 182 h19 v6 a3 3 0 0 1 -3 3 h-18 a3 3 0 0 1 -3 -3 c0 -3 2 -6 5 -6Z" fill="#4a3226" />
      <path d="M100 182 h-19 v6 a3 3 0 0 0 3 3 h18 a3 3 0 0 0 3 -3 c0 -3 -2 -6 -5 -6Z" fill="#4a3226" />
      {/* 몸통 */}
      <path d="M57 120 C57 110 67 106 80 106 C93 106 103 110 103 120 L105 160 C95 165 65 165 55 160Z" fill={coat ? shirt : tunic} />
      {!coat ? <path d="M70 107 L80 118 L90 107" fill="none" stroke="#e9eef2" strokeWidth="3" strokeLinejoin="round" /> : null}
      {coat ? (
        <>
          <path d="M57 120 C57 110 67 106 76 106 L78 166 C70 166 61 164 55 161Z" fill={coatColor} />
          <path d="M103 120 C103 110 93 106 84 106 L82 166 C90 166 99 164 105 161Z" fill={coatColor} />
          <path d="M76 106 L70 124 L78 130Z M84 106 L90 124 L82 130Z" fill={stage >= 6 ? "#e3b23c" : "#3b7489"} />
          <path d="M76 107 L78 166 M84 107 L82 166" stroke={trim} strokeWidth="1.6" fill="none" />
          <path d="M62 110 L100 150" stroke="#6b4a2f" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : null}
      {/* 2단계: 허리띠와 주머니 */}
      {stage >= 2 ? (
        <>
          <rect x="55" y="147" width="50" height="7" rx="2" fill="#5a3b25" />
          <rect x="76" y="146" width="9" height="9" rx="2" fill="none" stroke="#e3b23c" strokeWidth="2" />
          <rect x="88" y="150" width="11" height="10" rx="2.5" fill="#7a5233" />
        </>
      ) : null}
      {/* 팔 */}
      <path d="M58 118 C48 128 45 142 47 154" stroke={sleeve} strokeWidth="12" strokeLinecap="round" fill="none" />
      <path d="M102 118 C112 128 115 140 114 152" stroke={sleeve} strokeWidth="12" strokeLinecap="round" fill="none" />
      {stage >= 6 ? <path d="M42 150 h10 M109 148 h10" stroke="#e3b23c" strokeWidth="2.5" strokeLinecap="round" /> : null}
      <circle cx="47" cy="158" r="6.5" fill={SKIN} /><circle cx="114" cy="156" r="6.5" fill={SKIN} />
      {/* 4단계: 나침반 견장 */}
      {stage >= 4 ? (
        <>
          <path d="M48 118 C50 108 62 106 68 110 C66 118 58 124 48 122Z" fill="#b9c4cc" stroke="#7d8a93" strokeWidth="1.5" />
          <circle cx="92" cy="128" r="5.5" fill="#f4efe2" stroke={stage >= 6 ? "#e3b23c" : "#9aa7b0"} strokeWidth="2" />
          <path d="M92 124.5 L93.4 128 L92 131.5 L90.6 128Z" fill="#c0392b" />
        </>
      ) : null}
      {badgeIcon ? <><circle cx="68" cy="132" r="8" fill="#fff8e6" stroke="#e3b23c" strokeWidth="1.5" /><text x="68" y="135.6" fontSize="10" textAnchor="middle">{badgeIcon}</text></> : null}
      {/* 목·머리 */}
      <rect x="74" y="96" width="12" height="13" rx="4" fill={SKIN_SHADE} />
      <g transform="translate(80 74) scale(.86) translate(-80 -78)">
        <circle cx="44" cy="82" r="6.5" fill={SKIN_SHADE} /><circle cx="116" cy="82" r="6.5" fill={SKIN_SHADE} />
        <path d="M44 76 C44 52 60 42 80 42 C100 42 116 52 116 76 C116 100 100 114 80 114 C60 114 44 100 44 76Z" fill={SKIN} />
        <Hair kind={kind} />
        <path d="M60 72 q7 -4 13 -1 M87 71 q6 -3 13 1" stroke={HAIR_COLOR} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <ellipse cx="67" cy="83" rx="3.2" ry="4.2" fill="#1f2a33" /><ellipse cx="93" cy="83" rx="3.2" ry="4.2" fill="#1f2a33" />
        <circle cx="68" cy="81.5" r="1.1" fill="#fff" /><circle cx="94" cy="81.5" r="1.1" fill="#fff" />
        <path d="M78 90 q2 3 4 0" stroke={SKIN_SHADE} strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M73 98 q7 5 14 0" stroke="#8e4f40" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        {stage >= 6 ? (
          <>
            <path d="M36 58 C46 30 114 30 124 58 C108 52 52 52 36 58Z" fill="#1c2f4f" />
            <path d="M40 56 C56 50 104 50 120 56" stroke="#e3b23c" strokeWidth="3" fill="none" />
            <circle cx="80" cy="42" r="6" fill="#e3b23c" /><path d="M80 38.5 L81.2 41.6 L84.4 41.8 L81.9 43.8 L82.8 47 L80 45.2 L77.2 47 L78.1 43.8 L75.6 41.8 L78.8 41.6Z" fill="#1c2f4f" />
          </>
        ) : null}
      </g>
      {/* 직업 아이템 */}
      {icon ? (
        <g transform="translate(130 150)">
          <circle r="13" fill="#13212e" stroke={tier} strokeWidth="2" />
          <text y="5" fontSize="15" textAnchor="middle">{icon}</text>
        </g>
      ) : null}
    </g>
  );
}

/** 카드 모양 캐릭터 초상. 등급 색 테두리·받침대·배경빛 */
export function Avatar({ hair, background, icon, badgeIcon, stage = 1, size = 120 }: { hair: string; background: string; icon?: string | null; badgeIcon?: string | null; stage?: number; size?: number }) {
  const glow = AVATAR_BACKGROUND[isBackground(background) ? background : "sky"].color;
  const tier = TIER_COLOR[heroRank(stage).tier];
  return (
    <svg className="avatar" width={size} height={size * 1.2} viewBox="0 0 160 200" role="img" aria-label={`내 캐릭터 · ${heroRank(stage).title}`}>
      <rect width="160" height="200" rx="18" fill="#132233" />
      <circle cx="80" cy="96" r="78" fill={glow} opacity=".28" />
      <circle cx="80" cy="96" r="52" fill={glow} opacity=".28" />
      {stage >= 5 ? <circle cx="80" cy="96" r="70" fill="none" stroke={tier} strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="2 6" /> : null}
      <ellipse cx="80" cy="190" rx="54" ry="9" fill="none" stroke={tier} strokeOpacity=".7" strokeWidth="2" />
      <AvatarFigure hair={hair} icon={icon} badgeIcon={badgeIcon} stage={stage} />
      <rect x="1.5" y="1.5" width="157" height="197" rx="17" fill="none" stroke={tier} strokeWidth="3" />
    </svg>
  );
}
