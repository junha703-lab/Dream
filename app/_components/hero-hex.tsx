// 캐릭터 카드의 육각형. 어떤 힘이 자랐는지 모양으로 보여 준다(친구와 비교하는 순위가 아니다).
import { radarScale } from "../../lib/odyssey/hero.ts";

export function HeroHex({ stats }: { stats: { stat: string; value: number; color: string }[] }) {
  const c = 100; const r = 62;
  const top = Math.max(0, ...stats.map((s) => s.value));
  const scale = radarScale(top);
  const at = (i: number, ratio: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / stats.length;
    return [c + Math.cos(a) * r * ratio, c + Math.sin(a) * r * ratio].map((v) => Math.round(v * 10) / 10);
  };
  const ratio = (v: number) => Math.max(Math.min(v, scale) / scale, 0.05);
  const ring = (k: number) => stats.map((_, i) => at(i, k).join(",")).join(" ");
  const best = top ? stats.filter((s) => s.value === top).map((s) => s.stat) : [];
  return (
    <figure className="hero-hex">
      <svg viewBox="0 0 200 200" role="img" aria-label={`능력치 육각형: ${stats.map((s) => `${s.stat} ${s.value}`).join(", ")}`}>
        {[1, 2 / 3, 1 / 3].map((k) => <polygon key={k} points={ring(k)} fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.2)" strokeWidth="1.2" />)}
        {stats.map((s, i) => { const [x, y] = at(i, 1); return <line key={s.stat} x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,.14)" strokeWidth="1.2" />; })}
        <polygon points={stats.map((s, i) => at(i, ratio(s.value)).join(",")).join(" ")} fill="#4fd1c5" fillOpacity=".4" stroke="#4fd1c5" strokeWidth="2.6" strokeLinejoin="round" />
        {stats.map((s, i) => { const [x, y] = at(i, ratio(s.value)); return s.value ? <circle key={s.stat} cx={x} cy={y} r="4" fill={s.color} stroke="#fff" strokeWidth="1.6" /> : null; })}
        {stats.map((s, i) => { const [x, y] = at(i, 1.32); return <text key={s.stat} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="15" fontWeight="800" fill={best.includes(s.stat) ? "#fff" : "#a9bccb"}>{s.stat}</text>; })}
      </svg>
      <figcaption>{!best.length ? "업무를 확인받으면 모양이 자라요" : best.length <= 2 ? <>가장 자란 힘 <b>{best.join(" · ")}</b></> : "여러 힘이 고르게 자라요"}<small>바깥 선 {scale}점</small></figcaption>
    </figure>
  );
}
