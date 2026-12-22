// 6각형 역량 레이더(SVG). 바깥 선은 10 → 20 → 50 → 100점으로 넓어진다(radarScale).
// 꼭짓점마다 역량 색 점과 이름·숫자 꼬리표를 달아, 작은 화면에서도 읽히게 한다.
import { radarScale } from "../../lib/odyssey/hero.ts";

export function Radar({ values }: { values: { label: string; value: number; color: string }[] }) {
  const size = 320; const c = size / 2; const r = 108; const n = values.length;
  const max = radarScale(Math.max(0, ...values.map((v) => v.value)));
  const point = (i: number, ratio: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * r * ratio, c + Math.sin(a) * r * ratio];
  };
  const ring = (ratio: number) => values.map((_, i) => point(i, ratio).join(",")).join(" ");
  const ratioOf = (v: number) => Math.max(Math.min(v, max) / max, 0.04);
  const shape = values.map((v, i) => point(i, ratioOf(v.value)).join(",")).join(" ");
  return (
    <svg className="radar" viewBox={`-70 -16 ${size + 140} ${size + 32}`} role="img" aria-label={values.map((v) => `${v.label} ${v.value}`).join(", ")}>
      <defs>
        <linearGradient id="radar-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#46c3c5" stopOpacity=".55" /><stop offset="1" stopColor="#7a5cf0" stopOpacity=".45" /></linearGradient>
      </defs>
      {[1, 0.75, 0.5, 0.25].map((ratio, k) => <polygon key={ratio} points={ring(ratio)} fill={k % 2 ? "#f6fafb" : "#eef5f7"} stroke="#d6e4ea" strokeWidth="1.2" />)}
      {values.map((_, i) => { const [x, y] = point(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#d6e4ea" strokeWidth="1.2" />; })}
      <polygon points={shape} fill="url(#radar-fill)" stroke="#1f9aa8" strokeWidth="3" strokeLinejoin="round" />
      {values.map((v, i) => { const [x, y] = point(i, ratioOf(v.value)); return <circle key={v.label} cx={x} cy={y} r="6" fill={v.color} stroke="#fff" strokeWidth="2.5" />; })}
      {values.map((v, i) => {
        const [x, y] = point(i, 1.27);
        const w = v.label.length * 13 + 34;
        return (
          <g key={`t-${v.label}`} transform={`translate(${x} ${y})`}>
            <rect x={-w / 2} y="-14" width={w} height="28" rx="14" fill="#fff" stroke={v.color} strokeWidth="1.5" />
            <circle cx={-w / 2 + 13} cy="0" r="4.5" fill={v.color} />
            <text x="6" y="1" textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="800" fill="#183b4a">{v.label} <tspan fill={v.color}>{v.value}</tspan></text>
          </g>
        );
      })}
    </svg>
  );
}
