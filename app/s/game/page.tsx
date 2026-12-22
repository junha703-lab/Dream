import Link from "next/link";
import { notFound } from "next/navigation";
import { studentGate } from "@/lib/server/session.ts";
import { classHasGames, studentGame } from "@/lib/server/services/game.ts";
import { GAME_HOURS, type GameSteps } from "@/lib/odyssey/game.ts";
import { RefreshAt } from "../../_components/refresh-at.tsx";

const MARK = { done: "✅", waiting: "⏳", todo: "⬜" } as const;

function Steps({ steps, boardOpen }: { steps: GameSteps; boardOpen: boolean }) {
  const list = [
    { key: "task", label: "오늘의 업무", state: steps.task }, { key: "extra", label: "한 가지 더", state: steps.extra },
    { key: "posting", label: boardOpen ? "공고 한 개" : "공고 한 개 (공고가 열리면 할 수 있어요)", state: steps.posting },
  ] as const;
  return (
    <ul className="game-steps">
      {list.map((s) => <li key={s.key}><span aria-hidden="true">{MARK[s.state]}</span> {s.label}{s.state === "waiting" ? <small> 확인 기다림</small> : s.state === "done" ? <small> 확인 완료</small> : null}</li>)}
    </ul>
  );
}

export default async function GamePage() {
  const { db, student, today, open } = await studentGate();
  if (!(await classHasGames(db, student.classId))) notFound();
  const { state, steps, game, refreshIn } = await studentGame(db, student.id, student.classId, today, undefined, student.tester);
  const boardOpen = open.has("job_board");
  const refresh = refreshIn === null ? null : <RefreshAt ms={refreshIn} />;
  if (state === "closed") {
    return (
      <section className="card game-stage">
        {refresh}
        <span className="game-orb" aria-hidden="true">⏰</span>
        <h2>중간놀이와 점심시간에 이용해주세요</h2>
        <div className="row" style={{ justifyContent: "center" }}>{GAME_HOURS.map((h) => <span key={h.label} className="pill">{h.label} {h.from}~{h.to}</span>)}</div>
        <Steps steps={steps} boardOpen={boardOpen} />
      </section>
    );
  }
  if (state !== "open" || !game) {
    const waiting = state === "waiting";
    return (
      <section className="card game-stage">
        {refresh}
        <span className="game-orb" aria-hidden="true">{waiting ? "⏳" : "🔒"}</span>
        <h2>{waiting ? "확인을 기다리고 있어요" : "세 가지를 하면 열려요"}</h2>
        <Steps steps={steps} boardOpen={boardOpen} />
        {waiting ? <a className="btn btn--ghost" href="/s/game">다시 확인하기</a>
          : steps.task === "todo" || steps.extra === "todo" ? <Link className="btn" href="/s#tasks">업무 하러 가기</Link>
          : boardOpen ? <Link className="btn" href="/s/jobs">공고 보러 가기</Link> : null}
      </section>
    );
  }
  return (
    <section className="card game-stage game-stage--open">
      {refresh}
      <span className="game-orb" aria-hidden="true">🎮</span>
      <span className="pill pill--leaf">오늘 할 일 완료!</span>
      <h2>{game.title}</h2>
      {game.description ? <p>{game.description}</p> : null}
      <a className="btn btn--sun" href={game.url} target="_blank" rel="noopener noreferrer">게임 시작하기</a>
      <p className="muted">오늘은 우리 반 모두 같은 게임을 해요. 다른 사이트로 가지 않고, 시간이 끝나면 바로 멈춰요.</p>
    </section>
  );
}
