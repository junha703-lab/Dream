import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { gameBoard } from "@/lib/server/services/game.ts";
import { GAME_HOURS } from "@/lib/odyssey/game.ts";
import { ActionForm } from "../../_components/action-form.tsx";
import { chooseGameAction, toggleGameAction } from "../../actions.ts";
import { GameForm } from "./game-form.tsx";

const GROUPS = [
  { state: "open", title: "세 가지를 다 했어요", tone: "pill--leaf" },
  { state: "waiting", title: "확인을 기다려요", tone: "pill--sun" },
  { state: "locked", title: "아직 할 일이 남았어요", tone: "pill--gray" },
] as const;

export default async function TeacherGamePage() {
  const { db, teacher, today } = await requireTeacher();
  const board = await gameBoard(db, teacher.classId, today);
  const picked = board.games.find((g) => g.id === board.todayId);
  return (
    <>
      <section className="card stack">
        <div><span className="eyebrow">오늘의 게임</span><h1>{picked ? picked.title : board.schoolDay ? "아직 올린 게임이 없어요" : "오늘은 게임이 쉬어요"}</h1></div>
        <p className="muted">오늘의 업무, 한 가지 더, 공고 한 개를 모두 확인받은 학생만 {GAME_HOURS.map((h) => `${h.label}(${h.from}~${h.to})`).join("와 ")}에 열 수 있어요. 게임은 하루에 하나가 랜덤으로 뽑히고, 반 전체가 같은 게임을 해요.</p>
        {board.schoolDay && picked ? (
          <div className="game-people">
            {GROUPS.map((g) => {
              const list = board.people.filter((p) => p.state === g.state);
              return (
                <div key={g.state}>
                  <p><span className={`pill ${g.tone}`}>{g.title} {list.length}명</span> {g.state === "waiting" && list.length ? <Link href="/t/review">업무 확인하러 가기</Link> : null}</p>
                  <p>{list.map((p) => `${p.number}. ${p.name}`).join(", ") || "없어요"}</p>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>
      <div className="grid-2">
        <section className="card stack">
          <div><span className="eyebrow">새 게임</span><h2>교육용 게임 링크 올리기</h2></div>
          <GameForm />
        </section>
        <section className="card stack">
          <div><span className="eyebrow">게임 목록</span><h2>올려 둔 게임 {board.games.length}개</h2></div>
          {board.games.length ? board.games.map((g) => (
            <div key={g.id} className="task-item stack">
              <div><strong>{g.title}</strong> {g.id === board.todayId ? <span className="pill pill--leaf">오늘의 게임</span> : !g.active ? <span className="pill pill--gray">쉬는 중</span> : null}
                {g.description ? <p className="muted">{g.description}</p> : null}
                <a className="game-url" href={g.url} target="_blank" rel="noopener noreferrer">{g.url}</a></div>
              <div className="row">
                {board.schoolDay && g.active && g.id !== board.todayId ? <ActionForm action={chooseGameAction} inline><input type="hidden" name="gameId" value={g.id} /><button className="btn btn--small">오늘은 이 게임</button></ActionForm> : null}
                <ActionForm action={toggleGameAction} inline><input type="hidden" name="gameId" value={g.id} /><input type="hidden" name="active" value={g.active ? "0" : "1"} /><button className="btn btn--ghost btn--small">{g.active ? "쉬게 하기" : "다시 쓰기"}</button></ActionForm>
              </div>
              <details><summary>고치기</summary><GameForm game={{ id: g.id, title: g.title, url: g.url, description: g.description }} /></details>
            </div>
          )) : <p className="muted">링크를 여러 개 올려 두면 날마다 다른 게임이 뽑혀요.</p>}
        </section>
      </div>
    </>
  );
}
