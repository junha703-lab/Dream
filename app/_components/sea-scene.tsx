// 로그인 배경: 하늘, 구름, 섬과 등대, 세 겹의 파도, 작은 배. 모두 장식이라 스크린리더에서 숨긴다.
const wavePath = (y: number, amp: number) =>
  `M0 ${y} Q 60 ${y - amp} 120 ${y} T 240 ${y} T 360 ${y} T 480 ${y} T 600 ${y} T 720 ${y} T 840 ${y} T 960 ${y} T 1080 ${y} T 1200 ${y} T 1320 ${y} V 400 H 0 Z`;

export function SeaScene() {
  return (
    <div className="sea-scene" aria-hidden="true">
      <div className="sun-disc" />
      <span className="cloud cloud--a" /><span className="cloud cloud--b" /><span className="cloud cloud--c" />
      <svg className="island" viewBox="0 0 140 40"><path d="M0 40 Q 40 6 80 10 Q 120 14 140 40 Z" fill="#8fd1a8" /><path d="M30 40 Q 60 22 100 24 Q 120 28 130 40 Z" fill="#6fbf8e" /></svg>
      <div className="lighthouse" />
      <svg className="wave wave--back" viewBox="0 0 1200 400" preserveAspectRatio="none"><path d={wavePath(40, 10)} fill="#8fd6e0" /></svg>
      <svg className="wave wave--mid" viewBox="0 0 1200 400" preserveAspectRatio="none"><path d={wavePath(44, 12)} fill="#4fbccb" /></svg>
      <div className="boat">
        <svg viewBox="0 0 120 110">
          <path d="M58 12 L58 74" stroke="#5b4a3a" strokeWidth="4" strokeLinecap="round" />
          <path d="M62 16 L100 66 L62 66 Z" fill="#ffffff" stroke="#d6e6ea" strokeWidth="2" />
          <path d="M54 24 L24 66 L54 66 Z" fill="#ffd27a" />
          <path d="M58 12 L76 18 L58 24 Z" fill="#e8684a" />
          <path d="M14 76 L106 76 L94 96 Q 60 102 26 96 Z" fill="#e8684a" />
          <path d="M18 82 L102 82" stroke="#ffffff" strokeWidth="3" opacity=".7" />
        </svg>
      </div>
      <svg className="wave wave--front" viewBox="0 0 1200 400" preserveAspectRatio="none"><path d={wavePath(48, 14)} fill="#1f9aa8" /><path d={wavePath(52, 10)} fill="none" stroke="#ffffff" strokeWidth="3" opacity=".55" /></svg>
    </div>
  );
}
