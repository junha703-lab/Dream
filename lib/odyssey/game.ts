// 오늘의 게임: 오늘 기본업무를 하나 이상 확인받은 학생만 참여한다. 게임은 하루에 하나, 반 전체가 같은 게임을 한다.

export const GAME = { titleMax: 30, descriptionMax: 80, urlMax: 500 } as const;

export type GameInput = { title: string; url: string; description: string };

export function checkGame(input: GameInput): { ok: true; game: GameInput } | { ok: false; message: string } {
  const title = input.title.trim(), description = input.description.trim(), raw = input.url.trim();
  if (!title || title.length > GAME.titleMax) return { ok: false, message: `게임 이름을 ${GAME.titleMax}글자 안으로 적어 주세요.` };
  if (description.length > GAME.descriptionMax) return { ok: false, message: `설명은 ${GAME.descriptionMax}글자 안으로 적어 주세요.` };
  let url: URL;
  try { url = new URL(raw); } catch { return { ok: false, message: "링크를 다시 확인해 주세요. https://로 시작해야 해요." }; }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".") || url.href.length > GAME.urlMax) return { ok: false, message: "링크를 다시 확인해 주세요. https://로 시작해야 해요." };
  return { ok: true, game: { title, description, url: url.href } };
}

/** closed: 쉬는 날·항해 전후, locked: 아직 기록 없음, waiting: 확인 기다림, open: 참여 가능 */
export type GameState = "closed" | "locked" | "waiting" | "open";

export function gameState(schoolDay: boolean, todayStatuses: readonly string[]): GameState {
  if (!schoolDay) return "closed";
  if (todayStatuses.includes("confirmed")) return "open";
  return todayStatuses.includes("pending") ? "waiting" : "locked";
}

/** 가장 오래 안 한 게임 가운데 하나를 랜덤으로. 모든 게임을 한 번씩 하기 전에는 같은 게임이 다시 나오지 않는다 */
export function pickGame<T extends { pickedOn: string | null }>(games: readonly T[], random: () => number = Math.random): T | null {
  if (!games.length) return null;
  const oldest = games.reduce((min, g) => ((g.pickedOn ?? "") < min ? g.pickedOn ?? "" : min), games[0].pickedOn ?? "");
  const pool = games.filter((g) => (g.pickedOn ?? "") === oldest);
  return pool[Math.floor(random() * pool.length)];
}
