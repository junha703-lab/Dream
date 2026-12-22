// 로그인 배경: 노을 바다 너머 미래 도시와, 그곳을 바라보는 탐험대 세 명. 모두 직접 그린 장식이라 스크린리더에서 숨긴다.
// 움직임은 CSS transform·opacity만 써서 느린 태블릿에서도 가볍다.

/** 먼 도시의 건물 [x, 너비, 높이, 지붕 모양] */
const FAR: [number, number, number, "flat" | "spire" | "slope"][] = [
  [120, 54, 120, "flat"], [182, 40, 190, "slope"], [230, 62, 150, "flat"], [300, 44, 250, "spire"], [352, 70, 176, "slope"],
  [930, 56, 170, "flat"], [994, 46, 270, "spire"], [1048, 74, 200, "slope"], [1130, 50, 310, "flat"], [1188, 66, 220, "slope"], [1262, 44, 260, "spire"], [1316, 80, 180, "flat"], [1404, 56, 230, "slope"], [1470, 70, 150, "flat"],
];
const NEAR: typeof FAR = [
  [0, 74, 150, "slope"], [84, 56, 96, "flat"], [1010, 60, 104, "flat"], [1084, 70, 168, "slope"], [1170, 54, 120, "flat"], [1236, 78, 206, "slope"], [1326, 60, 140, "flat"], [1398, 84, 250, "spire"], [1496, 104, 176, "slope"],
];
const HORIZON = 600;

function Towers({ list, fill, light }: { list: typeof FAR; fill: string; light: string }) {
  return <>{list.map(([x, w, h, roof]) => {
    const y = HORIZON - h;
    const top = roof === "slope" ? `L${x} ${y + 26} L${x + w} ${y}` : roof === "spire" ? `L${x} ${y} L${x + w * .36} ${y - 18} L${x + w / 2} ${y - 86} L${x + w * .64} ${y - 18} L${x + w} ${y}` : `L${x} ${y} L${x + w} ${y}`;
    return <g key={x}>
      <path d={`M${x} ${HORIZON} ${top} L${x + w} ${HORIZON}Z`} fill={fill} />
      {[.26, .5, .74].map((c) => <path key={c} d={`M${x + w * c} ${y + 38} V${HORIZON - 34}`} stroke={light} strokeWidth={w * .1} strokeDasharray="9 8" opacity=".34" />)}
    </g>;
  })}</>;
}

const RAYS = Array.from({ length: 11 }, (_, i) => -100 + i * 20);

function Backdrop() {
  return (
    <svg className="dusk-back" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="dk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4b2a78" /><stop offset=".3" stopColor="#a63f8e" /><stop offset=".62" stopColor="#f0667c" /><stop offset=".86" stopColor="#ffab6b" /><stop offset="1" stopColor="#ffd98f" /></linearGradient>
        <linearGradient id="dk-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9f72" /><stop offset=".2" stopColor="#d9567f" /><stop offset=".6" stopColor="#7c3384" /><stop offset="1" stopColor="#3a1d5c" /></linearGradient>
        <radialGradient id="dk-glow"><stop offset="0" stopColor="#fff3c4" stopOpacity=".95" /><stop offset=".35" stopColor="#ffd080" stopOpacity=".5" /><stop offset="1" stopColor="#ff9a6b" stopOpacity="0" /></radialGradient>
        <linearGradient id="dk-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9528c" /><stop offset="1" stopColor="#ff9f7b" /></linearGradient>
        <linearGradient id="dk-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8c3a86" /><stop offset="1" stopColor="#d95f80" /></linearGradient>
        <linearGradient id="dk-ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffe6a8" stopOpacity=".42" /><stop offset="1" stopColor="#ffe6a8" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="1600" height="620" fill="url(#dk-sky)" />
      <g className="dusk-rays">{RAYS.map((a, i) => <path key={a} d={`M-10 0 L${i % 2 ? -46 : -72} -900 L${i % 2 ? 46 : 72} -900 L10 0Z`} fill="url(#dk-ray)" transform={`translate(640 ${HORIZON - 40}) rotate(${a})`} />)}</g>
      <circle cx="640" cy={HORIZON - 60} r="420" fill="url(#dk-glow)" />
      <circle cx="640" cy={HORIZON - 60} r="150" fill="#fff0bf" />
      <g className="dusk-cloud">
        <path d="M-40 250 L150 236 L210 206 L330 214 L390 190 L520 226 L470 240 L600 262 L320 268 L250 284 L-40 280Z" fill="#8f3a8c" opacity=".6" />
        <path d="M150 236 L210 206 L330 214 L390 190 L520 226 L388 204 L330 226 L214 217Z" fill="#ffb37d" opacity=".8" />
        <path d="M880 150 L1040 136 L1110 104 L1240 118 L1300 92 L1460 132 L1640 128 L1640 172 L1180 178 L1100 194 L930 182Z" fill="#74317f" opacity=".6" />
        <path d="M1040 136 L1110 104 L1240 118 L1300 92 L1460 132 L1298 106 L1240 130 L1114 116Z" fill="#ff9d7c" opacity=".75" />
        <path d="M760 372 L900 360 L960 342 L1100 356 L1250 350 L1320 368 L1080 382 L960 392Z" fill="#ffc08a" opacity=".5" />
      </g>
      <Towers list={FAR} fill="url(#dk-far)" light="#ffe0a3" />
      {/* 미래 도시의 큰 바퀴 */}
      <g transform={`translate(880 ${HORIZON - 104})`} stroke="#c9528c" fill="none"><circle r="78" strokeWidth="8" /><circle r="60" strokeWidth="3" /><path d="M0 -78 V78 M-78 0 H78 M-55 -55 L55 55 M55 -55 L-55 55" strokeWidth="3" /><path d="M0 0 L-44 104 M0 0 L44 104" strokeWidth="8" /></g>
      <Towers list={NEAR} fill="url(#dk-near)" light="#ffd38a" />
      {/* 하늘을 나는 배 */}
      <g className="dusk-airship"><path d="M0 0 C40 -34 150 -36 200 -4 C150 26 44 26 0 0Z" fill="#6a2c7c" /><path d="M8 -4 C50 -32 146 -32 192 -6 C140 -18 60 -18 8 -4Z" fill="#ffc07f" /><path d="M-22 -24 L18 -2 L-22 20 L-10 -2Z" fill="#c2406f" /><path d="M72 22 L82 42 H128 L140 21Z" fill="#4b2168" /><path d="M88 32 H124" stroke="#ffe09a" strokeWidth="5" strokeDasharray="7 5" /></g>
      <rect y={HORIZON} width="1600" height="300" fill="url(#dk-sea)" />
      <g className="dusk-glint" fill="#fff0bf">
        <path d="M470 606 H810 L770 613 H520Z" opacity=".95" /><path d="M540 628 H756 L720 636 H580Z" opacity=".8" /><path d="M500 652 H700 L660 661 H540Z" opacity=".65" /><path d="M590 682 H790 L750 692 H630Z" opacity=".5" /><path d="M520 716 H720 L680 728 H560Z" opacity=".38" /><path d="M600 760 H780 L740 773 H640Z" opacity=".28" />
      </g>
      <g className="dusk-swell" fill="#fff" opacity=".16"><path d="M60 650 H250 L220 657 H96Z" /><path d="M940 640 H1180 L1150 647 H980Z" /><path d="M1240 700 H1500 L1460 710 H1290Z" /><path d="M120 742 H380 L340 754 H170Z" /><path d="M900 780 H1220 L1170 793 H960Z" /></g>
    </svg>
  );
}

/** 뒷모습의 탐험대. 해를 바라보고 서서 테두리에 노을빛을 받는다 */
function Crew() {
  return (
    <svg className="dusk-crew" viewBox="0 0 900 640" preserveAspectRatio="xMidYMax meet">
      <defs>
        <radialGradient id="dk-star"><stop offset="0" stopColor="#fffbe0" /><stop offset=".3" stopColor="#ffd75e" stopOpacity=".85" /><stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></radialGradient>
        <linearGradient id="dk-cape" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff7a4d" /><stop offset=".45" stopColor="#d23259" /><stop offset="1" stopColor="#8b1f55" /></linearGradient>
      </defs>
      {/* 왼쪽: 머리를 묶고 헤드폰을 쓴 탐험가 */}
      <g className="crew-one"><g transform="translate(205 118)">
        <path className="crew-hair" d="M12 44 C-30 8 -86 22 -150 -6 C-132 26 -150 40 -176 48 C-128 62 -116 78 -128 100 C-78 92 -34 88 8 82Z" fill="#5a2148" />
        <path className="crew-hair" d="M8 50 C-36 28 -84 38 -138 16 C-108 40 -110 54 -138 62 C-92 62 -40 66 6 66Z" fill="#8e3357" />
        <path d="M-62 540 L-54 322 H58 L66 540 H12 L4 372 L-8 540Z" fill="#33204f" />
        <path d="M-76 196 C-72 160 -40 146 0 146 C40 146 72 160 76 196 L68 348 C30 360 -30 360 -68 348Z" fill="#14808b" />
        <path d="M34 150 C62 156 74 172 76 196 L68 348 L40 354 C52 290 54 214 34 150Z" fill="#0d5870" />
        <path d="M-72 330 C-30 342 30 342 70 330 L68 352 C30 364 -30 364 -68 352Z" fill="#0a4259" />
        {/* 허리에 올린 팔 */}
        <path d="M-66 176 C-104 206 -126 244 -122 262 C-108 290 -82 304 -60 312" fill="none" stroke="#14808b" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" /><circle cx="-58" cy="312" r="17" fill="#d98263" />
        <path d="M70 184 C90 226 94 270 88 316" fill="none" stroke="#0d5870" strokeWidth="35" strokeLinecap="round" /><circle cx="86" cy="334" r="17" fill="#b5604f" />
        {/* 배낭 */}
        <path d="M-46 176 Q-46 158 -28 158 H30 Q48 158 48 176 L52 288 Q52 308 32 308 H-30 Q-50 308 -50 288Z" fill="#f2a03d" /><path d="M20 158 H30 Q48 158 48 176 L52 288 Q52 308 32 308 H14 C28 260 30 206 20 158Z" fill="#c96a35" /><path d="M-46 206 H49" stroke="#8a4030" strokeWidth="7" /><rect x="-26" y="230" width="52" height="46" rx="8" fill="#ffc466" /><path d="M-26 244 H26" stroke="#c96a35" strokeWidth="5" />
        <path d="M-14 120 H16 V156 C6 164 -6 164 -14 156Z" fill="#b5604f" />
        <path d="M-50 74 C-52 30 -26 8 2 8 C34 8 54 32 52 74 C50 108 30 132 2 132 C-26 132 -46 108 -50 74Z" fill="#6d2850" />
        <path d="M18 12 C42 20 54 42 52 74 C50 108 30 132 2 132 C34 104 36 52 18 12Z" fill="#451a42" />
        <path d="M-32 34 C-20 22 -8 18 4 18" fill="none" stroke="#ff9a6a" strokeWidth="6" strokeLinecap="round" />
        <path d="M-50 74 C-54 -14 58 -14 54 74" fill="none" stroke="#f7ece4" strokeWidth="10" /><rect x="-64" y="58" width="22" height="44" rx="10" fill="#ff5f7a" /><rect x="44" y="58" width="22" height="44" rx="10" fill="#c93866" />
      </g></g>
      {/* 오른쪽: 망원경을 든 탐험가 */}
      <g className="crew-three"><g transform="translate(700 146)">
        <path d="M-60 510 L-56 304 H56 L64 510 H12 L2 356 L-10 510Z" fill="#2a2450" />
        <path d="M-78 190 C-72 156 -40 142 0 142 C40 142 72 156 78 190 L68 326 C30 338 -30 338 -68 326Z" fill="#e8683f" />
        <path d="M30 145 C60 152 74 166 78 190 L68 326 L36 333 C52 276 52 204 30 145Z" fill="#b03c48" />
        <path d="M-70 268 C-28 280 30 280 72 268" fill="none" stroke="#ffb65c" strokeWidth="10" /><path d="M-72 308 C-30 320 30 320 71 308" fill="none" stroke="#5a2148" strokeWidth="17" /><rect x="-13" y="302" width="26" height="24" rx="4" fill="#ffcf66" />
        <path d="M-54 156 L50 320" stroke="#5a2148" strokeWidth="13" /><path d="M34 270 h44 q10 0 10 10 v38 q0 12 -12 12 h-36 q-12 0 -12 -12 v-38 q0 -10 6 -10Z" fill="#7a3a46" />
        <path d="M-68 178 C-90 220 -96 262 -92 302" fill="none" stroke="#e8683f" strokeWidth="36" strokeLinecap="round" /><circle cx="-92" cy="322" r="17" fill="#d98263" />
        <path d="M-15 116 H15 V152 C6 160 -6 160 -15 152Z" fill="#a9583f" />
        <path d="M-50 72 C-50 32 -28 8 2 8 C32 8 52 32 50 72 C48 106 28 130 0 130 C-28 130 -48 106 -50 72Z" fill="#c97556" />
        <path d="M-54 82 L-66 54 L-54 46 L-64 18 L-40 18 L-38 -12 L-12 2 L4 -22 L20 0 L46 -10 L44 18 L66 22 L54 48 L64 62 L52 84 C46 110 24 118 0 118 C-26 118 -46 108 -54 82Z" fill="#2c2358" />
        <path d="M-54 46 L-64 18 L-40 18 L-38 -12 L-12 2 L4 -22 L8 -2 L-10 16 L-32 10 L-32 32 L-50 34Z" fill="#ff8f62" opacity=".85" />
        {/* 망원경 */}
        <g className="crew-scope"><path d="M66 176 C100 170 112 140 104 100" fill="none" stroke="#b03c48" strokeWidth="35" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M52 78 L104 58 L112 78 L58 96Z" fill="#8a4030" /><path d="M100 54 L160 30 L172 60 L110 82Z" fill="#e39a3b" /><path d="M156 26 L182 16 L198 54 L170 64Z" fill="#ffd27a" /><path d="M110 82 L172 60 L168 50 L106 72Z" fill="#a9562f" /><circle cx="106" cy="86" r="18" fill="#c97556" /></g>
      </g></g>
      {/* 가운데: 빛나는 나침반을 든 대장 */}
      <g className="crew-two"><g transform="translate(450 96)">
        <path d="M-64 560 L-58 340 H60 L70 560 H14 L4 390 L-10 560Z" fill="#241a45" />
        <g className="crew-arm"><path d="M66 184 C108 176 134 140 138 84" fill="none" stroke="#2b2a66" strokeWidth="42" strokeLinecap="round" strokeLinejoin="round" /><path d="M125 92 L153 96" stroke="#ffcf66" strokeWidth="12" strokeLinecap="round" /><circle cx="141" cy="64" r="20" fill="#d98263" /><path d="M128 50 q-4 -18 8 -20 M142 48 q0 -20 11 -18 M153 54 q8 -14 14 -6" stroke="#d98263" strokeWidth="11" strokeLinecap="round" fill="none" />
          <circle className="crew-glow" cx="148" cy="4" r="112" fill="url(#dk-star)" /><circle cx="148" cy="4" r="33" fill="#6d2850" stroke="#ffd75e" strokeWidth="7" /><path d="M148 -22 L155 -3 L174 4 L155 11 L148 30 L141 11 L122 4 L141 -3Z" fill="#fffbe0" /></g>
        <path d="M-72 172 C-112 214 -118 262 -108 308" fill="none" stroke="#2b2a66" strokeWidth="40" strokeLinecap="round" /><circle cx="-105" cy="330" r="19" fill="#d98263" />
        <path d="M-84 200 C-78 160 -44 146 0 146 C44 146 78 160 84 200 L76 372 H-76Z" fill="#2b2a66" />
        <path className="crew-cape" d="M-74 160 C-30 146 30 146 72 160 C92 250 96 360 92 470 C70 456 56 470 36 482 C14 462 -12 470 -34 490 C-58 458 -84 462 -116 470 C-128 440 -164 436 -206 440 C-138 366 -98 262 -74 160Z" fill="url(#dk-cape)" />
        <path className="crew-cape" d="M-24 156 C-34 270 -44 380 -34 490 C-58 458 -84 462 -116 470 C-76 376 -44 270 -24 156Z M28 154 C46 268 48 380 36 482 C56 470 70 456 92 470 C96 360 88 250 66 158Z" fill="#6b1748" opacity=".45" />
        <path d="M-84 186 C-84 156 -48 146 -26 152 L-32 178 C-52 174 -70 182 -78 196Z M84 186 C84 156 48 146 26 152 L32 178 C52 174 70 182 78 196Z" fill="#ffcf66" />
        <path d="M-30 150 C-14 168 14 168 30 150 L26 134 H-26Z" fill="#1d1c4d" />
        <path d="M-46 84 C-46 112 -26 136 0 136 C26 136 46 112 46 84Z" fill="#3c1c3c" /><path d="M12 134 C34 128 46 108 46 84 H28 C28 106 24 122 12 134Z" fill="#260f30" />
        <circle cx="-48" cy="90" r="10" fill="#d98263" /><circle cx="48" cy="90" r="10" fill="#b5604f" />
        <path d="M-54 82 C-58 58 -52 46 -46 42 H46 C52 46 58 58 54 82 C24 92 -24 92 -54 82Z" fill="#1d1c4d" /><path d="M-55 70 C-24 80 24 80 55 70 L54 82 C24 92 -24 92 -54 82Z" fill="#ffcf66" />
        <path d="M-68 48 C-70 18 -34 0 2 0 C38 0 70 18 68 48 C40 60 -40 60 -68 48Z" fill="#f7ece4" /><path d="M20 2 C48 8 70 24 68 48 C54 54 36 56 18 57 C38 40 36 18 20 2Z" fill="#d49aa8" />
      </g></g>
    </svg>
  );
}

const SPARKS = [[8, 62, 0], [17, 78, 2.4], [27, 54, 4.1], [38, 84, 1.2], [46, 66, 5.3], [57, 80, 3.2], [68, 58, .8], [79, 74, 4.6], [91, 64, 2]] as const;

export function SeaScene() {
  return (
    <div className="sea-scene" aria-hidden="true">
      <Backdrop />
      <Crew />
      {SPARKS.map(([x, y, d]) => <i key={x} className="dusk-spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `-${d}s` }} />)}
      <div className="dusk-shade" />
    </div>
  );
}
