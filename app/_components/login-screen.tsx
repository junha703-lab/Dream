"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { loginAction, type FormState } from "../actions.ts";
import { SeaScene } from "./sea-scene.tsx";

export function LoginScreen() {
  const router = useRouter();
  const [role, setRole] = useState<"student" | "teacher">("student");
  // 실패해도 학급코드·이름은 남겨 둔다(PIN만 다시 입력)
  const [classCode, setClassCode] = useState("");
  const [name, setName] = useState("");
  const [state, formAction, pending] = useActionState<FormState, FormData>(loginAction, {});
  const sailing = Boolean(state.ok && state.redirect);

  // 서버가 로그인을 확인한 뒤에만 배가 출발한다.
  useEffect(() => {
    if (!state.ok || !state.redirect) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => router.replace(state.redirect!), reduce ? 50 : 1150);
    return () => window.clearTimeout(timer);
  }, [state, router]);

  return (
    <main className={`sea-page${sailing ? " is-sailing" : ""}`}>
      <SeaScene />
      <div className="sea-content">
        <section className="brand-block">
          <h1 className="dusk-logo">
            <span className="sr-only">FUTURE ODYSSEY 미래탐험대</span>
            <svg viewBox="0 0 520 226" aria-hidden="true">
              <g transform="skewX(-10) translate(38 0)" fontFamily="'Arial Black', 'Segoe UI Black', 'Avenir Next', 'Helvetica Neue', Pretendard, sans-serif" fontWeight="900" fontSize="96" stroke="#2d1046" strokeWidth="16" strokeLinejoin="round" paintOrder="stroke">
                <text x="0" y="88" fill="#ffffff" textLength="356" lengthAdjust="spacingAndGlyphs">FUTURE</text>
                <text x="0" y="194" fill="#ffd23f" textLength="450" lengthAdjust="spacingAndGlyphs">ODYSSEY</text>
              </g>
              <path d="M34 104 H470 L506 109 L470 114 H32Z" fill="#ff5f7a" stroke="#2d1046" strokeWidth="6" paintOrder="stroke" />
            </svg>
          </h1>
          <p className="dusk-sub"><b>미래탐험대</b> 교실에서 시작하는 나의 미래 항해</p>
        </section>
        <form className="login-card" action={formAction}>
          <h2>{role === "student" ? "나의 미래 항해 시작" : "선생님 입장"}</h2>
          <div className="role-switch" role="group" aria-label="누구로 들어가나요">
            <button type="button" aria-pressed={role === "student"} onClick={() => setRole("student")}>학생</button>
            <button type="button" aria-pressed={role === "teacher"} onClick={() => setRole("teacher")}>선생님</button>
          </div>
          <input type="hidden" name="role" value={role} />
          <label className="field"><span>학급코드</span><input className="input" name="classCode" value={classCode} onChange={(e) => setClassCode(e.target.value)} autoComplete="off" inputMode="text" required placeholder="예: 603" /></label>
          <label className="field"><span>이름</span><input className="input" name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" required placeholder="예: 김민준" /></label>
          <label className="field">
            <span>{role === "student" ? "숫자 4자리 PIN" : "PIN"}</span>
            <input className="input pin-input" name="pin" type="password" inputMode="numeric" pattern={role === "student" ? "[0-9]{4}" : "[0-9]{4,8}"} maxLength={role === "student" ? 4 : 8} autoComplete="off" required placeholder="••••" />
          </label>
          {state.ok === false && state.message ? <p className="notice notice--error" role="alert">{state.message}</p> : null}
          <button className="btn btn--wide dusk-go" type="submit" disabled={pending || sailing}>{pending ? "확인하는 중…" : sailing ? "출항!" : "항해 시작 →"}</button>
          <p className="login-help">{role === "student" ? "🎫 선생님이 준 입장권에 학급코드와 첫 비밀번호가 있어요." : "계정 정보는 학급 관리자에게 확인하세요."}</p>
        </form>
      </div>
      <div className="sea-fade" />
    </main>
  );
}
