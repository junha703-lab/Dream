// 꿈 상점 그림: 남색 밤하늘, 노란 별, 반짝이는 꿈보따리. 외부 그림 없이 직접 그린 SVG다.
// 별 자리는 정해진 수식으로 만들어 서버와 화면이 같은 그림을 그린다(무작위 X).

/** 꼭짓점 다섯 개 별 */
export function starPoints(cx: number, cy: number, r: number, inner = 0.45): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * inner : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

/** 정해진 수식으로 흩뿌린 별 자리(0~1 비율) */
function field(n: number, seed: number) {
  const out: { x: number; y: number; s: number; d: number }[] = [];
  let v = seed;
  const next = () => { v = (v * 9301 + 49297) % 233280; return v / 233280; };
  for (let i = 0; i < n; i++) out.push({ x: next(), y: next(), s: next(), d: next() });
  return out;
}

/** 배경 별밭. 부모 상자를 가득 채운다 */
export function StarField({ count = 46, seed = 7 }: { count?: number; seed?: number }) {
  const stars = field(count, seed);
  return (
    <svg className="star-field" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {stars.map((s, i) => {
        const x = s.x * 1000, y = s.y * 400;
        const delay = `${(s.d * 4).toFixed(2)}s`;
        if (s.s > 0.86) return <polygon key={i} className="twinkle" style={{ animationDelay: delay }} points={starPoints(x, y, 7 + s.s * 5)} fill="#ffd84d" />;
        if (s.s > 0.6) return <g key={i} className="twinkle" style={{ animationDelay: delay }}><path d={`M${x} ${y - 7}v14M${x - 7} ${y}h14`} stroke="#ffe58a" strokeWidth="1.6" strokeLinecap="round" /><circle cx={x} cy={y} r="1.8" fill="#fff6c8" /></g>;
        return <circle key={i} className="twinkle twinkle--soft" style={{ animationDelay: delay }} cx={x} cy={y} r={0.8 + s.s * 1.6} fill="#fff3b0" />;
      })}
    </svg>
  );
}

const PATTERN = [[176, 166], [224, 166], [200, 190], [148, 198], [252, 196], [122, 226], [174, 218], [226, 218], [278, 226], [200, 240]] as const;
const BODY = "M200 126C238 126 272 150 296 182c26 34 26 66-2 78-30 10-158 10-188 0-28-12-28-44-2-78 24-32 58-56 96-56Z";

/** 꿈보따리: 별무늬 보자기를 위에서 묶고, 매듭 사이로 꿈 별이 피어오른다 */
export function DreamBundle({ size = 260, className, uid = "db" }: { size?: number; className?: string; uid?: string }) {
  return (
    <svg className={`dream-bundle${className ? ` ${className}` : ""}`} width={size} height={size * 0.82} viewBox="40 20 320 262" role="img" aria-label="별이 피어오르는 꿈보따리" focusable="false">
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#ffe27a" stopOpacity=".55" />
          <stop offset=".55" stopColor="#ffcf3f" stopOpacity=".14" />
          <stop offset="1" stopColor="#ffcf3f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-cloth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7d5cf0" />
          <stop offset=".55" stopColor="#5a3fd0" />
          <stop offset="1" stopColor="#36248f" />
        </linearGradient>
        <linearGradient id={`${uid}-knot`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b80ff" />
          <stop offset="1" stopColor="#5a3fd0" />
        </linearGradient>
        <linearGradient id={`${uid}-band`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e0a400" />
          <stop offset=".5" stopColor="#ffd84d" />
          <stop offset="1" stopColor="#e0a400" />
        </linearGradient>
        <clipPath id={`${uid}-body-clip`}><path d={BODY} /></clipPath>
      </defs>

      {/* 뒤에서 비추는 빛 */}
      <circle cx="200" cy="150" r="150" fill={`url(#${uid}-glow)`} className="bundle-aura" />
      {/* 바닥 그림자와 빛 웅덩이 */}
      <ellipse cx="200" cy="268" rx="122" ry="11" fill="#0a0f33" opacity=".55" />
      <ellipse cx="200" cy="266" rx="88" ry="6" fill="#ffd84d" opacity=".18" />

      <g className="bundle-body">
        {/* 보자기 몸통: 매듭 쪽으로 모여 올라가는 둥근 보따리 */}
        <path d={BODY} fill={`url(#${uid}-cloth)`} />
        <g clipPath={`url(#${uid}-body-clip)`}>
          {/* 매듭에서 퍼져 내려가는 천의 주름 */}
          <path d="M200 132C176 170 158 214 150 270M200 132c24 38 42 82 50 138M200 132c-3 46-2 92 0 138M200 132C160 156 122 196 104 250M200 132c40 24 78 64 96 118" stroke="#2a1b78" strokeWidth="5" opacity=".3" fill="none" strokeLinecap="round" />
          <path d="M200 134C182 170 170 210 166 262M200 134c18 36 30 76 34 128" stroke="#a48cff" strokeWidth="2.5" opacity=".35" fill="none" strokeLinecap="round" />
          {/* 금빛 띠와 바느질 */}
          <path d="M60 230c60 18 220 18 280 0v16c-60 20-220 20-280 0Z" fill={`url(#${uid}-band)`} />
          <path d="M70 239c60 17 200 17 260 0" stroke="#fff3b0" strokeWidth="1.6" strokeDasharray="4 5" fill="none" />
          {/* 별무늬 */}
          {PATTERN.map(([x, y], i) => <polygon key={i} points={starPoints(x, y, i % 3 ? 7 : 9)} fill="#ffd84d" opacity={i % 2 ? 0.95 : 0.78} />)}
          {/* 빛 반사 */}
          <path d="M128 214c6-26 22-48 46-64" stroke="#ffffff" strokeOpacity=".3" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M120 238c1-6 2-10 4-14" stroke="#ffffff" strokeOpacity=".3" strokeWidth="6" strokeLinecap="round" fill="none" />
          {/* 아래쪽 그늘 */}
          <path d="M80 250c60 26 180 26 240 0v30H80Z" fill="#1d1260" opacity=".35" />
        </g>
        {/* 묶은 두 귀(보자기 모서리) */}
        <path d="M192 124C176 104 150 82 118 72c-9-3-14 4-9 10 14 20 42 40 76 50Z" fill={`url(#${uid}-knot)`} />
        <path d="M208 124c16-20 42-42 74-52 9-3 14 4 9 10-14 20-42 40-76 50Z" fill={`url(#${uid}-knot)`} />
        <path d="M186 120C168 104 146 90 122 80" stroke="#c9bbff" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".75" />
        <path d="M214 120c18-16 40-30 64-40" stroke="#c9bbff" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".75" />
        <polygon points={starPoints(132, 84, 4)} fill="#ffd84d" opacity=".9" />
        <polygon points={starPoints(268, 84, 4)} fill="#ffd84d" opacity=".9" />
        {/* 매듭 */}
        <path d="M178 134c8 6 36 6 44 0" stroke="#2a1b78" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".5" />
        <ellipse cx="200" cy="126" rx="19" ry="14" fill="#6a4fe6" />
        <ellipse cx="194" cy="121" rx="8" ry="4.5" fill="#c3b3ff" opacity=".75" />
        <polygon points={starPoints(200, 128, 6)} fill="#ffd84d" />
      </g>

      {/* 피어오르는 꿈 별 */}
      <g className="bundle-sparks">
        <polygon className="spark s1" points={starPoints(178, 84, 9)} fill="#ffd84d" />
        <polygon className="spark s2" points={starPoints(226, 70, 12)} fill="#ffe27a" />
        <polygon className="spark s3" points={starPoints(200, 44, 7)} fill="#fff1a8" />
        <circle className="spark s4" cx="160" cy="58" r="3" fill="#fff6c8" />
        <circle className="spark s5" cx="246" cy="40" r="2.5" fill="#fff6c8" />
        <path className="spark s6" d="M276 104v12M270 110h12" stroke="#ffe27a" strokeWidth="2" strokeLinecap="round" />
        <path className="spark s7" d="M122 112v10M117 117h10" stroke="#ffe27a" strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* 굴러 나온 별 두 개 */}
      <polygon points={starPoints(318, 258, 9)} fill="#ffd84d" transform="rotate(18 318 258)" />
      <polygon points={starPoints(86, 262, 6)} fill="#ffe27a" transform="rotate(-14 86 262)" />
    </svg>
  );
}

/** 초승달 */
export function Moon({ size = 64 }: { size?: number }) {
  return (
    <svg className="dream-moon" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs><radialGradient id="moon-glow" cx="50%" cy="50%" r="50%"><stop offset=".55" stopColor="#ffe27a" stopOpacity=".35" /><stop offset="1" stopColor="#ffe27a" stopOpacity="0" /></radialGradient></defs>
      <circle cx="32" cy="32" r="32" fill="url(#moon-glow)" />
      <path d="M40 12a20 20 0 1 0 12 30A16 16 0 0 1 40 12Z" fill="#ffe27a" />
      <circle cx="30" cy="38" r="2.4" fill="#e9c24a" opacity=".6" />
      <circle cx="24" cy="28" r="1.6" fill="#e9c24a" opacity=".5" />
    </svg>
  );
}
