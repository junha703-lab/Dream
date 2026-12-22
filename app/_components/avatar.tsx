// 학생 캐릭터(2D SVG). 성장단계가 오를수록 장비가 하나씩 더해진다.
// 1 기본 옷 → 2 가죽 허리띠 → 3 탐험가 코트·가방끈 → 4 나침반 견장 → 5 개척자 망토 → 6 선장 모자·금장식
import { isBackground, parseLook, partColor, type AvatarHair, type AvatarLook } from "../../lib/odyssey/world.ts";
import { heroRank, type HeroTier } from "../../lib/odyssey/hero.ts";
import { AvatarScene } from "./avatar-scene.tsx";

/** 색을 조금 어둡게(그림자·코트용) */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - amount))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, "0")).join("")}`;
}
export const TIER_COLOR: Record<HeroTier, string> = { bronze: "#c98b52", silver: "#aebdca", gold: "#e3b23c", legend: "#b48cff" };

/** 머리 앞쪽(얼굴 위에 그린다). 얼굴 중심 (80, 78), 반지름 36 기준 */
function Hair({ kind, color }: { kind: AvatarHair; color: string }) {
  const top = <path d="M44 78 C40 44 60 32 80 32 C102 32 121 45 116 78 C112 64 104 58 94 57 C78 66 58 62 50 62 C47 66 45 71 44 78Z" fill={color} />;
  const sideBang = <path d="M44 78 C40 44 60 32 80 32 C102 32 121 45 116 78 C113 62 100 52 84 54 C70 56 60 64 52 60 C48 66 45 71 44 78Z" fill={color} />;
  // 단발: 가지런한 앞머리와 턱 길이에서 안으로 말리는 옆머리
  if (kind === "bob") return <><path d="M80 31 C52 31 37 51 37 78 C37 92 37 102 41 109 C46 114 54 112 56 106 C52 95 51 82 53 69 C62 72 71 71 80 70 C89 71 98 72 107 69 C109 82 108 95 104 106 C106 112 114 114 119 109 C123 102 123 92 123 78 C123 51 108 31 80 31Z" fill={color} /><path d="M66 50 C63 57 62 63 63 70 M80 48 V69 M94 50 C97 57 98 63 97 70" stroke={shade(color, .28)} strokeWidth="1.8" fill="none" strokeLinecap="round" /><path d="M54 48 C62 38 74 36 84 37" stroke="#fff" strokeOpacity=".25" strokeWidth="4" fill="none" strokeLinecap="round" /></>;
  // 웨이브: 정수리부터 물결치는 끝까지 한 덩어리로 이어지고 귀를 덮는다
  if (kind === "wave") return <><path d="M80 31 C52 31 37 50 37 76 C37 84 32 88 34 97 C36 104 31 110 35 119 C38 128 46 133 53 129 C59 124 52 117 55 109 C58 101 51 95 53 86 C53 81 53 77 55 73 C66 68 76 59 80 46 C84 59 94 68 105 73 C107 77 107 81 107 86 C109 95 102 101 105 109 C108 117 101 124 107 129 C114 133 122 128 125 119 C129 110 124 104 126 97 C128 88 123 84 123 76 C123 50 108 31 80 31Z" fill={color} /><path d="M80 34 V46 M47 70 C43 80 48 88 44 98 C41 107 48 113 44 122 M113 70 C117 80 112 88 116 98 C119 107 112 113 116 122" stroke={shade(color, .28)} strokeWidth="1.8" fill="none" strokeLinecap="round" /><path d="M50 52 C56 42 64 38 73 37" stroke="#fff" strokeOpacity=".25" strokeWidth="4" fill="none" strokeLinecap="round" /></>;
  // 장발(남자): 가운데 가르마에 어깨까지 내려오고 끝이 삐죽한 머리
  if (kind === "shaggy") {
    const lock = <path d="M47 58 C38 72 38 92 41 107 L34 116 L46 113 L50 122 L55 110 C51 96 51 80 56 60Z" fill={color} />;
    return <>{lock}<g transform="translate(160 0) scale(-1 1)">{lock}</g><path d="M42 80 C37 48 55 31 80 31 C105 31 123 48 118 80 C115 66 104 56 85 46 C82 43 78 43 75 46 C56 56 45 66 42 80Z" fill={color} /><path d="M80 32 V43 M47 76 C45 88 46 98 47 106 M113 76 C115 88 114 98 113 106" stroke={shade(color, .3)} strokeWidth="1.8" fill="none" strokeLinecap="round" /></>;
  }
  if (kind === "parted") return <><path d="M43 79 C38 46 58 30 83 30 C107 30 122 46 117 79 C115 67 111 59 103 55 C89 55 74 50 66 41 C63 52 53 59 48 66 C45 70 44 74 43 79Z" fill={color} /><path d="M66 41 C68 36 71 33 75 31 M80 50 C88 53 96 54 104 53" stroke={shade(color, .3)} strokeWidth="1.8" fill="none" strokeLinecap="round" /></>;
  if (kind === "curly") return <><g fill={color}>{([[47, 68, 8], [48, 56, 10], [56, 44, 11], [68, 37, 11], [81, 34, 12], [94, 37, 11], [105, 45, 11], [112, 56, 10], [113, 68, 8], [62, 52, 9], [74, 50, 10], [87, 50, 10], [99, 53, 9]] as const).map(([x, y, q]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={q} />)}</g><g fill="none" stroke={shade(color, .3)} strokeWidth="1.8" strokeLinecap="round"><path d="M55 48 q5 -7 11 -2 M75 40 q6 -7 12 -1 M97 45 q7 -4 9 4 M66 54 q5 -5 10 0 M88 54 q5 -5 9 0" /></g></>;
  // 양갈래: 가운데 가르마 앞머리와 머리끈
  if (kind === "twin") return <><path d="M43 78 C39 47 57 31 80 31 C103 31 121 47 117 78 C113 64 104 55 88 50 C84 48 82 46 80 42 C78 46 76 48 72 50 C56 55 47 64 43 78Z" fill={color} /><circle cx="43" cy="70" r="5" fill="#ff8fb3" /><circle cx="117" cy="70" r="5" fill="#ff8fb3" /></>;
  if (kind === "spiky") return <path d="M44 78 C42 66 44 58 47 53 L40 46 L53 44 L51 32 L65 38 L72 24 L83 35 L97 25 L100 39 L114 36 L110 49 L122 54 L114 61 C116 67 117 72 116 78 C112 66 105 60 95 58 C79 65 60 63 51 62 C47 67 45 72 44 78Z" fill={color} />;
  // 긴 생머리: 옆 가르마 앞머리가 귀를 덮으며 가슴까지 곧게 이어진다
  if (kind === "long") return <><path d="M80 31 C52 31 38 50 38 78 C38 98 37 116 40 131 C45 135 53 134 56 130 C53 113 51 95 53 76 C60 73 80 64 91 45 C95 60 100 69 107 76 C109 95 107 113 104 130 C107 134 115 135 120 131 C123 116 122 98 122 78 C122 50 108 31 80 31Z" fill={color} /><path d="M91 45 C92 40 90 36 88 33 M46 72 C44 92 45 112 47 128 M114 72 C116 92 115 112 113 128" stroke={shade(color, .28)} strokeWidth="1.8" fill="none" strokeLinecap="round" /><path d="M50 53 C56 43 65 38 75 37" stroke="#fff" strokeOpacity=".25" strokeWidth="4" fill="none" strokeLinecap="round" /></>;
  if (kind === "ponytail") return <>{sideBang}<circle cx="116" cy="52" r="5" fill={shade(color, .25)} /></>;
  if (kind === "bun") return <><circle cx="80" cy="30" r="12" fill={color} /><path d="M72 36 q8 -5 16 0" stroke={shade(color, .3)} strokeWidth="2" fill="none" />{top}</>;
  if (kind === "buzz") return <path d="M45 74 C43 48 60 38 80 38 C100 38 117 48 115 74 C110 60 98 52 80 52 C62 52 50 60 45 74Z" fill={color} />;
  return top;
}

/** 머리 뒤쪽(몸보다 먼저 그려서 어깨 뒤로 넘어간다) */
function HairBack({ kind, color }: { kind: AvatarHair; color: string }) {
  if (kind === "bob") return <path d="M80 32 C50 32 37 54 37 80 C37 98 40 110 48 113 H112 C120 110 123 98 123 80 C123 54 110 32 80 32Z" fill={shade(color, .2)} />;
  if (kind === "wave") return <path d="M80 32 C50 32 38 54 38 78 C36 96 34 112 40 124 C52 131 108 131 120 124 C126 112 124 96 122 78 C122 54 110 32 80 32Z" fill={shade(color, .2)} />;
  if (kind === "long") return <path d="M80 32 C50 32 38 54 38 80 C38 102 38 118 42 130 H118 C122 118 122 102 122 80 C122 54 110 32 80 32Z" fill={shade(color, .2)} />;
  if (kind === "shaggy") return <path d="M80 32 C48 32 36 56 38 84 C37 100 38 112 35 122 L48 119 L56 128 L67 121 L80 129 L93 121 L104 128 L112 119 L125 122 C122 112 123 100 122 84 C124 56 112 32 80 32Z" fill={shade(color, .2)} />;
  if (kind === "twin") return <g fill={color}><path d="M46 64 C26 62 18 82 23 102 C25 113 31 121 38 126 C44 116 46 100 47 82Z" /><path d="M114 64 C134 62 142 82 137 102 C135 113 129 121 122 126 C116 116 114 100 113 82Z" /></g>;
  if (kind === "ponytail") return <path d="M112 50 C132 56 134 84 126 104 C122 92 120 76 108 64Z" fill={color} />;
  return null;
}

function Eyes({ kind }: { kind: string }) {
  const ink = "#1f2a33";
  if (kind === "smile") return <path d="M62 84 q5 -6 10 0 M88 84 q5 -6 10 0" stroke={ink} strokeWidth="3" strokeLinecap="round" fill="none" />;
  if (kind === "sharp") return <><path d="M61 82 q6 -4 12 0 q-6 5 -12 0Z M87 82 q6 -4 12 0 q-6 5 -12 0Z" fill={ink} /><circle cx="68" cy="81.4" r="1" fill="#fff" /><circle cx="94" cy="81.4" r="1" fill="#fff" /></>;
  if (kind === "calm") return <><path d="M61 84 h12 M87 84 h12" stroke={ink} strokeWidth="3" strokeLinecap="round" /><path d="M62 81 q5 -2 10 0 M88 81 q5 -2 10 0" stroke={ink} strokeWidth="1.6" strokeLinecap="round" fill="none" opacity=".5" /></>;
  return <><ellipse cx="67" cy="83" rx="3.2" ry="4.2" fill={ink} /><ellipse cx="93" cy="83" rx="3.2" ry="4.2" fill={ink} /><circle cx="68" cy="81.5" r="1.1" fill="#fff" /><circle cx="94" cy="81.5" r="1.1" fill="#fff" /></>;
}

function Mouth({ kind }: { kind: string }) {
  if (kind === "grin") return <path d="M71 96 q9 10 18 0Z" fill="#8e3f33" stroke="#8e3f33" strokeWidth="1.5" strokeLinejoin="round" />;
  if (kind === "calm") return <path d="M74 98 h12" stroke="#8e4f40" strokeWidth="2.4" strokeLinecap="round" />;
  if (kind === "wow") return <ellipse cx="80" cy="98" rx="3.4" ry="4" fill="#8e3f33" />;
  return <path d="M73 98 q7 5 14 0" stroke="#8e4f40" strokeWidth="2.4" strokeLinecap="round" fill="none" />;
}

function Accessory({ kind, hairKind }: { kind: string; hairKind: AvatarHair }) {
  if (kind === "glasses") return <g fill="none" stroke="#2a2f36" strokeWidth="2"><circle cx="67" cy="83" r="8" /><circle cx="93" cy="83" r="8" /><path d="M75 82 q5 -3 10 0 M59 81 l-12 -3 M101 81 l12 -3" /></g>;
  if (kind === "pin") return <path d={hairKind === "buzz" ? "M100 50 l2.4 5 5.4.6 -4 3.7 1 5.3 -4.8 -2.6 -4.8 2.6 1 -5.3 -4 -3.7 5.4 -.6Z" : "M102 54 l2.4 5 5.4.6 -4 3.7 1 5.3 -4.8 -2.6 -4.8 2.6 1 -5.3 -4 -3.7 5.4 -.6Z"} fill="#ffd166" stroke="#d79a1a" strokeWidth="1" />;
  if (kind === "headphones") return <g><path d="M42 80 C40 40 120 40 118 80" stroke="#30343b" strokeWidth="5" fill="none" /><rect x="36" y="72" width="12" height="20" rx="5" fill="#e8684a" /><rect x="112" y="72" width="12" height="20" rx="5" fill="#e8684a" /></g>;
  if (kind === "flower") return <g transform="translate(108 56)">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-6" rx="4.2" ry="6" fill="#ff8fb3" stroke="#e0668f" strokeWidth=".8" transform={`rotate(${a})`} />)}<circle r="3.4" fill="#ffd166" /></g>;
  if (kind === "bandage") return <g transform="rotate(-18 100 94)"><rect x="92" y="90" width="16" height="7" rx="3" fill="#f6d3a8" stroke="#d8ad7c" strokeWidth="1" /><circle cx="98" cy="93.5" r=".8" fill="#c99a68" /><circle cx="102" cy="93.5" r=".8" fill="#c99a68" /></g>;
  return null;
}

/** 다른 그림 안에 넣을 수 있는 캐릭터(160×200 크기) */
export function AvatarFigure({ hair, icon, badgeIcon, stage = 1 }: { hair: string; icon?: string | null; badgeIcon?: string | null; stage?: number }) {
  const look: AvatarLook = parseLook(hair);
  const kind = look.hair;
  const HAIR_COLOR = partColor("hc", look.hc);
  const SKIN = partColor("sk", look.sk);
  const SKIN_SHADE = shade(SKIN, .08);
  const outfit = partColor("ou", look.ou);
  const tier = TIER_COLOR[heroRank(stage).tier];
  const coat = stage >= 3;
  const trim = stage >= 6 ? "#e3b23c" : coat ? "#d9c7a3" : "transparent";
  const shirt = "#e9eef2";
  const tunic = outfit;
  const coatColor = stage >= 6 ? "#1c2f4f" : shade(outfit, .25);
  const sleeve = coat ? coatColor : tunic;
  const girl = look.ge === "girl";
  const headAt = "translate(80 74) scale(.86) translate(-80 -78)";
  // 머리·윗몸을 조금 줄여 위로 올리고, 남는 자리에 다리를 길게 그린다
  const upperAt = "translate(11.2 4.4) scale(.86)";
  // 여자 캐릭터는 윗몸을 날씬하게
  const bodyAt = girl ? "translate(80 0) scale(.84 1) translate(-80 0)" : undefined;
  const leg = girl ? { l: 68, r: 82, w: 10 } : { l: 64, r: 82, w: 14 };
  return (
    <g>
      <ellipse className="av-shadow" cx="80" cy="191" rx="38" ry="5.5" fill="#000" opacity=".22" />
      <g transform={upperAt}>
      {/* 5단계: 망토(몸 뒤) */}
      <g transform={bodyAt}>
      {stage >= 5 ? <path d="M58 114 C46 140 40 168 34 188 C58 194 102 194 126 188 C120 168 114 140 102 114Z" fill="#8c2f45" /> : null}
      {stage >= 5 ? <path d="M64 120 C56 146 52 170 50 186 C66 190 94 190 110 186 C108 170 104 146 96 120Z" fill="#6e2236" /> : null}
      </g>
      <g transform={headAt}><HairBack kind={kind} color={HAIR_COLOR} /></g>
      </g>
      {/* 다리·신발 */}
      <g className="av-leg-l"><rect x={leg.l} y="134" width={leg.w} height="51" rx="5" fill={girl ? "#39465a" : "#2a3644"} />
      <path d={`M${leg.l - 2} 182 h${leg.w + 3} v6 a3 3 0 0 1 -3 3 h${-leg.w - 1} a3 3 0 0 1 -3 -3 c0 -3 1 -6 4 -6Z`} fill="#4a3226" /></g>
      <g className="av-leg-r"><rect x={leg.r} y="134" width={leg.w} height="51" rx="5" fill={girl ? "#39465a" : "#2a3644"} />
      <path d={`M${leg.r + leg.w + 2} 182 h${-leg.w - 3} v6 a3 3 0 0 0 3 3 h${leg.w + 1} a3 3 0 0 0 3 -3 c0 -3 -1 -6 -4 -6Z`} fill="#4a3226" /></g>
      {/* 여자 캐릭터는 무릎 아래까지 오는 주름치마 */}
      {girl ? <><path d="M63 134 L97 134 L107 171 C94 176 66 176 53 171Z" fill={shade(outfit, coat ? .38 : .12)} /><path d="M69 142 L62 173 M76.5 142 L74 174.5 M83.5 142 L86 174.5 M91 142 L98 173" stroke={shade(outfit, .5)} strokeWidth="1.5" strokeLinecap="round" /></> : null}
      <g transform={upperAt}>
      <g transform={bodyAt}>
      {/* 몸통 */}
      <path d="M57 120 C57 110 67 106 80 106 C93 106 103 110 103 120 L105 160 C95 165 65 165 55 160Z" fill={coat ? shirt : tunic} />
      {!coat ? <path d="M70 107 L80 118 L90 107" fill="none" stroke="#e9eef2" strokeWidth="3" strokeLinejoin="round" /> : null}
      {coat ? (
        <>
          <path d="M57 120 C57 110 67 106 76 106 L78 166 C70 166 61 164 55 161Z" fill={coatColor} />
          <path d="M103 120 C103 110 93 106 84 106 L82 166 C90 166 99 164 105 161Z" fill={coatColor} />
          <path d="M76 106 L70 124 L78 130Z M84 106 L90 124 L82 130Z" fill={stage >= 6 ? "#e3b23c" : outfit} />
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
      <g className="av-arm-l"><path d="M58 118 C48 128 45 142 47 154" stroke={sleeve} strokeWidth="12" strokeLinecap="round" fill="none" />
        {stage >= 6 ? <path d="M42 150 h10" stroke="#e3b23c" strokeWidth="2.5" strokeLinecap="round" /> : null}<circle cx="47" cy="158" r="6.5" fill={SKIN} /></g>
      <g className="av-arm-r"><path d="M102 118 C112 128 115 140 114 152" stroke={sleeve} strokeWidth="12" strokeLinecap="round" fill="none" />
        {stage >= 6 ? <path d="M109 148 h10" stroke="#e3b23c" strokeWidth="2.5" strokeLinecap="round" /> : null}<circle cx="114" cy="156" r="6.5" fill={SKIN} /></g>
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
      {look.ac === "scarf" ? <path d="M62 106 C70 112 90 112 98 106 L99 114 C90 120 70 120 61 114Z M86 114 L92 134 L84 134 L80 116Z" fill="#e8684a" /> : null}
      {look.ac === "goggles" ? <g><path d="M60 108 C70 116 90 116 100 108" stroke="#5a3b25" strokeWidth="4" fill="none" /><g fill="#9fe0f2" stroke="#b9873b" strokeWidth="2.6"><circle cx="71" cy="116" r="7" /><circle cx="89" cy="116" r="7" /></g><path d="M68 114 l4 -3 M86 114 l4 -3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></g> : null}
      </g>
      <g transform={headAt}>
        <circle cx="44" cy="82" r="6.5" fill={SKIN_SHADE} /><circle cx="116" cy="82" r="6.5" fill={SKIN_SHADE} />
        <path d="M44 76 C44 52 60 42 80 42 C100 42 116 52 116 76 C116 100 100 114 80 114 C60 114 44 100 44 76Z" fill={SKIN} />
        <Hair kind={kind} color={HAIR_COLOR} />
        <path d="M60 72 q7 -4 13 -1 M87 71 q6 -3 13 1" stroke={HAIR_COLOR} strokeWidth={girl ? 2 : 3} strokeLinecap="round" fill="none" />
        {girl ? <><path d="M62.4 81.6 q-2.6 -.4 -4 -2.8 M97.6 81.6 q2.6 -.4 4 -2.8" stroke="#1f2a33" strokeWidth="2" strokeLinecap="round" fill="none" /><ellipse cx="59" cy="93" rx="5" ry="3" fill="#f2798f" opacity=".4" /><ellipse cx="101" cy="93" rx="5" ry="3" fill="#f2798f" opacity=".4" /></> : null}
        <Eyes kind={look.ey} />
        <path d="M78 90 q2 3 4 0" stroke={shade(SKIN, .18)} strokeWidth="2" strokeLinecap="round" fill="none" />
        <Mouth kind={look.mo} />
        {stage >= 6 && look.ac === "headphones" ? null : <Accessory kind={look.ac} hairKind={kind} />}
        {stage >= 6 ? (
          <>
            <path d="M36 58 C46 30 114 30 124 58 C108 52 52 52 36 58Z" fill="#1c2f4f" />
            <path d="M40 56 C56 50 104 50 120 56" stroke="#e3b23c" strokeWidth="3" fill="none" />
            <circle cx="80" cy="42" r="6" fill="#e3b23c" /><path d="M80 38.5 L81.2 41.6 L84.4 41.8 L81.9 43.8 L82.8 47 L80 45.2 L77.2 47 L78.1 43.8 L75.6 41.8 L78.8 41.6Z" fill="#1c2f4f" />
          </>
        ) : null}
      </g>
      {look.ac === "spyglass" ? <g className="av-arm-l"><g transform="translate(46 156) rotate(-58)"><rect x="-6" y="-5" width="16" height="10" rx="2" fill="#7a4a24" /><rect x="10" y="-6" width="13" height="12" rx="2" fill="#a9692f" /><rect x="23" y="-7.5" width="11" height="15" rx="2" fill="#e3b23c" /><circle cx="0" cy="3" r="5.5" fill={SKIN} /></g></g> : null}
      {look.ac === "parrot" ? <g transform={`translate(${girl ? 106 : 112} 100)`}><path d="M4 8 L12 26 L3 22Z" fill="#2f6fd0" /><ellipse cx="0" cy="4" rx="8.5" ry="12" fill="#e0443e" /><path d="M2 0 C10 4 9 14 3 16Z" fill="#2fa35c" /><circle cx="-1" cy="-9" r="7.5" fill="#e0443e" /><ellipse cx="-3" cy="-9" rx="3.6" ry="4" fill="#fff" /><circle cx="-3" cy="-9.4" r="1.5" fill="#1f2a33" /><path d="M-7 -10 C-14 -9 -13 -2 -9 -2 C-9 -5 -8 -6 -6 -6Z" fill="#ffd166" /><path d="M-3 16 v3 M2 16 v3" stroke="#8a5429" strokeWidth="2" /></g> : null}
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
  const tier = TIER_COLOR[heroRank(stage).tier];
  return (
    <svg className="avatar" width={size} height={size * 1.25} viewBox="0 0 160 200" style={{ borderRadius: "11.25% / 9%", overflow: "hidden" }} role="img" aria-label={`내 캐릭터 · ${heroRank(stage).title}`}>
      <AvatarScene kind={isBackground(background) ? background : "sky"} />
      {stage >= 5 ? <circle cx="80" cy="96" r="70" fill="none" stroke={tier} strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="2 6" /> : null}
      <ellipse cx="80" cy="190" rx="54" ry="9" fill="none" stroke={tier} strokeOpacity=".7" strokeWidth="2" />
      <AvatarFigure hair={hair} icon={icon} badgeIcon={badgeIcon} stage={stage} />
      <rect x="1.5" y="1.5" width="157" height="197" rx="16.5" fill="none" stroke={tier} strokeWidth="3" />
    </svg>
  );
}
