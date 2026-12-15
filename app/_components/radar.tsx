// 6각형 역량 레이더(SVG). 값이 가장 큰 역량을 바깥 끝으로 맞춘다.
export function Radar({ values }: { values: { label: string; value: number; color: string }[] }) {
  const size = 320; const c = size / 2; const r = 112; const n = values.length;
  const max = Math.max(4, ...values.map((v) => v.value));
  const point = (i: number, ratio: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * r * ratio, c + Math.sin(a) * r * ratio];
  };
  const ring = (ratio: number) => values.map((_, i) => point(i, ratio).join(",")).join(" ");
  const shape = values.map((v, i) => point(i, v.value / max).join(",")).join(" ");
  return (
    <svg className="radar" viewBox={`-60 -20 ${size + 120} ${size + 40}`} role="img" aria-label={values.map((v) => `${v.label} ${v.value}`).join(", ")}>
      {[0.25, 0.5, 0.75, 1].map((ratio) => <polygon key={ratio} points={ring(ratio)} fill="none" stroke="#d9e9ee" />)}
      {values.map((_, i) => { const [x, y] = point(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#d9e9ee" />; })}
      <polygon points={shape} fill="rgba(31,154,168,.22)" stroke="#1f9aa8" strokeWidth="2.5" strokeLinejoin="round" />
      {values.map((v, i) => { const [x, y] = point(i, 1.2); return <text key={v.label} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="700" fill="#3d6170">{v.label} {v.value}</text>; })}
    </svg>
  );
}
