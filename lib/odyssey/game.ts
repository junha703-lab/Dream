// 오늘의 게임: 오늘의 업무, 한 가지 더, 공고 한 개를 모두 확인받은 학생만, 중간놀이와 점심시간에만 연다.
// 게임은 하루에 하나, 반 전체가 같은 게임을 한다.
import { SCHOOL_UTC_OFFSET_HOURS } from "./config.ts";

export const GAME = { titleMax: 30, descriptionMax: 80, urlMax: 500 } as const;

/** 게임을 열 수 있는 시간(한국 시각). 끝나는 시각이 되면 닫힌다 */
export const GAME_HOURS = [
  { label: "중간놀이", from: "10:20", to: "10:35" },
  { label: "점심시간", from: "12:10", to: "12:45" },
] as const;

const DAY_MS = 86_400_000;
const clockMs = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return (h * 60 + m) * 60_000; };

/** 지금 게임 시간인지, 열리거나 닫히는 다음 순간까지 몇 밀리초 남았는지 */
export function gameClock(now: Date): { inHours: boolean; nextMs: number } {
  const t = (now.getTime() + SCHOOL_UTC_OFFSET_HOURS * 3_600_000) % DAY_MS;
  const edges = GAME_HOURS.flatMap((h) => [clockMs(h.from), clockMs(h.to)]);
  return { inHours: GAME_HOURS.some((h) => t >= clockMs(h.from) && t < clockMs(h.to)), nextMs: (edges.find((e) => e > t) ?? edges[0] + DAY_MS) - t };
}

export type StepState = "todo" | "waiting" | "done";
export type GameSteps = { task: StepState; extra: StepState; posting: StepState };

/** 오늘 한 업무(종류별)와 오늘 낸 공고로 세 가지 조건을 살핀다 */
export function gameSteps(tasks: readonly { taskKey: string; status: string }[], postingStatuses: readonly string[]): GameSteps {
  const done = new Set(tasks.filter((t) => t.status === "confirmed").map((t) => t.taskKey)).size;
  const sent = new Set(tasks.filter((t) => t.status !== "returned").map((t) => t.taskKey)).size;
  const step = (n: number): StepState => (done >= n ? "done" : sent >= n ? "waiting" : "todo");
  return { task: step(1), extra: step(2), posting: postingStatuses.includes("confirmed") ? "done" : postingStatuses.includes("submitted") ? "waiting" : "todo" };
}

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

/** closed: 게임 시간이 아님(쉬는 날·항해 전후 포함), locked: 할 일이 남음, waiting: 모두 내고 확인 기다림, open: 참여 가능 */
export type GameState = "closed" | "locked" | "waiting" | "open";

export function gameState(openNow: boolean, steps: GameSteps): GameState {
  if (!openNow) return "closed";
  const all = [steps.task, steps.extra, steps.posting];
  if (all.every((s) => s === "done")) return "open";
  return all.includes("todo") ? "locked" : "waiting";
}

/** 가장 오래 안 한 게임 가운데 하나를 랜덤으로. 모든 게임을 한 번씩 하기 전에는 같은 게임이 다시 나오지 않는다 */
export function pickGame<T extends { pickedOn: string | null }>(games: readonly T[], random: () => number = Math.random): T | null {
  if (!games.length) return null;
  const oldest = games.reduce((min, g) => ((g.pickedOn ?? "") < min ? g.pickedOn ?? "" : min), games[0].pickedOn ?? "");
  const pool = games.filter((g) => (g.pickedOn ?? "") === oldest);
  return pool[Math.floor(random() * pool.length)];
}
