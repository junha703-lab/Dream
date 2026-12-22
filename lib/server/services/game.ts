// 오늘의 게임. 학생 함수는 로그인한 학생 ID만 받고, 조건을 채우기 전에는 게임 주소와 이름을 돌려주지 않는다.
import { and, asc, count, eq, ne } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { classrooms, gameLinks, postingApplications, students, taskSubmissions } from "../db/schema.ts";
import { checkGame, gameClock, gameState, gameSteps, pickGame, type GameInput, type GameState, type GameSteps } from "../../odyssey/game.ts";
import { isSchoolDay } from "../../odyssey/calendar.ts";
import { classVoyage } from "./progress.ts";
import type { Result } from "./student.ts";

export async function classHasGames(db: Db, classId: string): Promise<boolean> {
  const [row] = await db.select({ n: count() }).from(gameLinks).where(and(eq(gameLinks.classId, classId), eq(gameLinks.active, true)));
  return row.n > 0;
}

/** 오늘의 게임. 아직 없으면 하나 뽑아 저장한다(동시에 들어와도 반 전체가 같은 게임) */
export async function todayGame(db: Db, classId: string, today: string) {
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    await tx.select({ id: classrooms.id }).from(classrooms).where(eq(classrooms.id, classId)).for("update");
    const games = await tx.select().from(gameLinks).where(and(eq(gameLinks.classId, classId), eq(gameLinks.active, true)));
    const already = games.find((g) => g.pickedOn === today);
    if (already) return already;
    const picked = pickGame(games);
    if (picked) await tx.update(gameLinks).set({ pickedOn: today }).where(eq(gameLinks.id, picked.id));
    return picked;
  });
}

/** 선생님이 오늘의 게임을 직접 고른다 */
export async function chooseTodayGame(db: Db, classId: string, gameId: string, today: string): Promise<Result> {
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Db;
    await tx.select({ id: classrooms.id }).from(classrooms).where(eq(classrooms.id, classId)).for("update");
    const [game] = await tx.select({ id: gameLinks.id }).from(gameLinks).where(and(eq(gameLinks.id, gameId), eq(gameLinks.classId, classId), eq(gameLinks.active, true)));
    if (!game) return { ok: false as const, message: "게임을 찾을 수 없어요." };
    await tx.update(gameLinks).set({ pickedOn: null }).where(and(eq(gameLinks.classId, classId), eq(gameLinks.pickedOn, today), ne(gameLinks.id, gameId)));
    await tx.update(gameLinks).set({ pickedOn: today }).where(eq(gameLinks.id, gameId));
    return { ok: true as const };
  });
}

/** 이 학생이 오늘 게임을 열 조건 세 가지를 어디까지 했는지 */
export async function todayGameSteps(db: Db, studentId: string, day: number): Promise<GameSteps> {
  const [tasks, posted] = await Promise.all([
    db.select({ taskKey: taskSubmissions.taskKey, status: taskSubmissions.status }).from(taskSubmissions).where(and(eq(taskSubmissions.studentId, studentId), eq(taskSubmissions.day, day))),
    db.select({ status: postingApplications.status }).from(postingApplications).where(and(eq(postingApplications.studentId, studentId), eq(postingApplications.day, day))),
  ]);
  return gameSteps(tasks, posted.map((p) => p.status));
}

/** now는 진짜 시각이다(연습 날짜를 쓰는 중에도 시계는 실제로 간다) */
export async function studentGame(db: Db, studentId: string, classId: string, today: string, now: Date = new Date(), tester = false): Promise<{ state: GameState; steps: GameSteps; refreshIn: number | null; game: { title: string; description: string; url: string } | null }> {
  const voyage = await classVoyage(db, classId, today);
  const schoolDay = voyage.phase === "sailing" && isSchoolDay(today);
  const clock = gameClock(now);
  const steps = await todayGameSteps(db, studentId, voyage.day);
  if (tester) {
    // 테스트 계정은 시간과 조건 없이 연다. 쉬는 날에는 반 전체의 게임 차례를 건드리지 않게 뽑지 않는다
    const game = schoolDay ? await todayGame(db, classId, today)
      : (await db.select().from(gameLinks).where(and(eq(gameLinks.classId, classId), eq(gameLinks.active, true))).orderBy(asc(gameLinks.createdAt)))[0] ?? null;
    return { state: "open", steps, refreshIn: null, game: game && { title: game.title, description: game.description, url: game.url } };
  }
  const state = gameState(schoolDay && clock.inHours, steps);
  const base = { state, steps, refreshIn: schoolDay ? clock.nextMs : null };
  if (state !== "open") return { ...base, game: null };
  const game = await todayGame(db, classId, today);
  return { ...base, game: game && { title: game.title, description: game.description, url: game.url } };
}

export async function gameBoard(db: Db, classId: string, today: string) {
  const voyage = await classVoyage(db, classId, today);
  const schoolDay = voyage.phase === "sailing" && isSchoolDay(today);
  const picked = schoolDay ? await todayGame(db, classId, today) : null;
  const games = await db.select().from(gameLinks).where(eq(gameLinks.classId, classId)).orderBy(asc(gameLinks.createdAt));
  const people = await db.select({ id: students.id, name: students.displayName, number: students.studentNumber }).from(students)
    .where(and(eq(students.classId, classId), eq(students.accountStatus, "active"))).orderBy(asc(students.studentNumber));
  const subs = await db.select({ studentId: taskSubmissions.studentId, taskKey: taskSubmissions.taskKey, status: taskSubmissions.status }).from(taskSubmissions)
    .innerJoin(students, eq(students.id, taskSubmissions.studentId)).where(and(eq(students.classId, classId), eq(taskSubmissions.day, voyage.day)));
  const posted = await db.select({ studentId: postingApplications.studentId, status: postingApplications.status }).from(postingApplications)
    .innerJoin(students, eq(students.id, postingApplications.studentId)).where(and(eq(students.classId, classId), eq(postingApplications.day, voyage.day)));
  return {
    schoolDay, games, todayId: picked?.id ?? null,
    people: people.map((p) => ({ ...p, state: gameState(schoolDay, gameSteps(subs.filter((s) => s.studentId === p.id), posted.filter((s) => s.studentId === p.id).map((s) => s.status))) })),
  };
}

export async function saveGame(db: Db, classId: string, gameId: string | null, input: GameInput): Promise<Result> {
  const check = checkGame(input);
  if (!check.ok) return check;
  if (!gameId) { await db.insert(gameLinks).values({ classId, ...check.game }); return { ok: true }; }
  const updated = await db.update(gameLinks).set({ ...check.game, updatedAt: new Date() }).where(and(eq(gameLinks.id, gameId), eq(gameLinks.classId, classId))).returning({ id: gameLinks.id });
  return updated.length ? { ok: true } : { ok: false, message: "게임을 찾을 수 없어요." };
}

export async function setGameActive(db: Db, classId: string, gameId: string, active: boolean): Promise<Result> {
  // 오늘의 게임을 쉬게 하면 바로 다른 게임이 뽑히도록 오늘 표시를 지운다
  const updated = await db.update(gameLinks).set({ active, updatedAt: new Date(), ...(active ? {} : { pickedOn: null }) }).where(and(eq(gameLinks.id, gameId), eq(gameLinks.classId, classId))).returning({ id: gameLinks.id });
  return updated.length ? { ok: true } : { ok: false, message: "게임을 찾을 수 없어요." };
}
