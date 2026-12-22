// 학생 틀(layout)과 화면(page)이 똑같이 쓰는 조회. 한 요청 안에서는 한 번만 DB에 묻는다(요청이 끝나면 버린다).
import { cache } from "react";
import { attendedDates } from "./services/attendance.ts";
import { classHasGames } from "./services/game.ts";
import { heroSheet } from "./services/hero.ts";

export const pageAttendedDates = cache(attendedDates);
export const pageHasGames = cache(classHasGames);
export const pageHeroSheet = cache(heroSheet);
