import Link from "next/link";
import { notFound } from "next/navigation";
import { studentGate } from "@/lib/server/session.ts";
import { classHasGames, studentGame } from "@/lib/server/services/game.ts";

const LOCKED = {
  closed: { icon: "⚓", title: "오늘은 게임이 쉬어요", body: "학교에 오는 날, 업무를 확인받으면 열려요." },
  locked: { icon: "🔒", title: "업무를 하나 하면 열려요", body: "오늘 내 직업의 기본업무를 하나 하고 기록해 주세요. 확인받으면 오늘의 게임이 공개돼요." },
  waiting: { icon: "⏳", title: "확인을 기다리고 있어요", body: "업무 기록을 잘 냈어요! 확인이 끝나면 오늘의 게임이 공개돼요." },
} as const;

export default async function GamePage() {
  const { db, student, today } = await studentGate();
  if (!(await classHasGames(db, student.classId))) notFound();
  const { state, game } = await studentGame(db, student.id, student.classId, today);
  if (state !== "open" || !game) {
    const view = LOCKED[state === "open" ? "closed" : state];
    return (
      <section className="card game-stage">
        <span className="game-orb" aria-hidden="true">{view.icon}</span>
        <h2>{view.title}</h2>
        <p className="muted">{view.body}</p>
        {state === "locked" ? <Link className="btn" href="/s#tasks">업무 하러 가기</Link> : null}
        {state === "waiting" ? <a className="btn btn--ghost" href="/s/game">다시 확인하기</a> : null}
      </section>
    );
  }
  return (
    <section className="card game-stage game-stage--open">
      <span className="game-orb" aria-hidden="true">🎮</span>
      <span className="pill pill--leaf">오늘 업무 완료!</span>
      <h2>{game.title}</h2>
      {game.description ? <p>{game.description}</p> : null}
      <a className="btn btn--sun" href={game.url} target="_blank" rel="noopener noreferrer">게임 시작하기</a>
      <p className="muted">오늘은 우리 반 모두 같은 게임을 해요. 다른 사이트로 가지 않고, 선생님이 마치자고 하면 바로 멈춰요.</p>
    </section>
  );
}
