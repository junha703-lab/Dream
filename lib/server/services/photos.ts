// 업무 기록에 붙는 사진과, 선생님이 보는 직업별 포트폴리오.
// 사진은 브라우저에서 작은 JPEG로 줄여 보내고(위치 정보도 이때 사라진다), 표에는 그 파일만 둔다.
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/client.ts";
import { basicJobTasks, jobs, postingApplications, postings, students, taskSubmissions, workPhotos } from "../db/schema.ts";
import { PHOTO } from "../../odyssey/config.ts";
import type { Result } from "./student.ts";

/** JPEG인지, 크기가 맞는지 살핀다. 다른 파일을 사진인 척 올릴 수 없다 */
export function checkPhoto(data: Uint8Array): { ok: true } | { ok: false; message: string } {
  if (data.length > PHOTO.maxBytes) return { ok: false, message: "사진이 너무 커요. 다른 사진을 골라 주세요." };
  const jpeg = data.length > 4 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff && data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9;
  return jpeg ? { ok: true } : { ok: false, message: "사진 파일만 올릴 수 있어요. 사진을 다시 골라 주세요." };
}

/** 기록 하나에 사진 한 장. 다시 올리면 새 사진으로 바뀐다 */
export async function savePhoto(db: Db, studentId: string, target: { submissionId: string } | { applicationId: string }, data: Uint8Array): Promise<void> {
  await db.delete(workPhotos).where("submissionId" in target ? eq(workPhotos.submissionId, target.submissionId) : eq(workPhotos.applicationId, target.applicationId));
  // DB 드라이버마다 이진 값을 다루는 법이 달라 base64 글자로 주고받는다
  await db.insert(workPhotos).values({ studentId, ...target, data: sql`decode(${Buffer.from(data).toString("base64")}, 'base64')` });
}

/** 볼 수 있는 사람에게만 사진을 준다: 올린 본인, 확인을 부탁받은 친구, 우리 반 선생님 */
export async function readPhoto(db: Db, viewer: { role: "student"; id: string } | { role: "teacher"; classId: string }, photoId: string): Promise<Buffer | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(photoId)) return null;
  const [row] = await db.select({ studentId: workPhotos.studentId, classId: students.classId, verifierId: taskSubmissions.verifierStudentId, data: sql<string>`encode(${workPhotos.data}, 'base64')` })
    .from(workPhotos).innerJoin(students, eq(students.id, workPhotos.studentId)).leftJoin(taskSubmissions, eq(taskSubmissions.id, workPhotos.submissionId)).where(eq(workPhotos.id, photoId));
  if (!row) return null;
  const allowed = viewer.role === "teacher" ? row.classId === viewer.classId : row.studentId === viewer.id || row.verifierId === viewer.id;
  return allowed ? Buffer.from(row.data, "base64") : null;
}

export async function deletePhoto(db: Db, classId: string, photoId: string): Promise<Result> {
  const mine = db.select({ id: students.id }).from(students).where(eq(students.classId, classId));
  const gone = await db.delete(workPhotos).where(and(eq(workPhotos.id, photoId), inArray(workPhotos.studentId, mine))).returning({ id: workPhotos.id });
  return gone.length ? { ok: true } : { ok: false, message: "이미 지운 사진이에요." };
}

export type PortfolioItem = { id: string; job: string; jobTitle: string; jobIcon: string; title: string; name: string; number: number; hair: string; background: string; tester: boolean; summary: string; day: number; at: Date; confirmed: boolean; photoId: string | null; evidenceUrl: string | null; friendName: string | null };

/** 공고로 한 일은 직업과 따로 모은다 */
export const POSTING_JOB = "posting";

/** 우리 반이 한 일 모음. 돌려보낸 기록은 빼고, 새것이 먼저 온다 */
export async function portfolio(db: Db, classId: string): Promise<PortfolioItem[]> {
  const friend = alias(students, "friend");
  const who = { name: students.displayName, number: students.studentNumber, hair: students.avatarHair, background: students.avatarBackground, tester: students.tester };
  const [tasks, apps] = await Promise.all([
    db.select({ ...who, id: taskSubmissions.id, job: jobs.code, jobTitle: jobs.title, jobIcon: jobs.icon, title: basicJobTasks.title, summary: taskSubmissions.summary, day: taskSubmissions.day, at: taskSubmissions.submittedAt, status: taskSubmissions.status, photoId: workPhotos.id, evidenceUrl: taskSubmissions.evidenceUrl, friendName: friend.displayName })
      .from(taskSubmissions).innerJoin(students, eq(students.id, taskSubmissions.studentId)).innerJoin(basicJobTasks, eq(basicJobTasks.key, taskSubmissions.taskKey)).innerJoin(jobs, eq(jobs.code, basicJobTasks.jobCode))
      .leftJoin(workPhotos, eq(workPhotos.submissionId, taskSubmissions.id)).leftJoin(friend, eq(friend.id, taskSubmissions.verifierStudentId))
      .where(and(eq(students.classId, classId), ne(taskSubmissions.status, "returned"))).orderBy(desc(taskSubmissions.submittedAt)),
    db.select({ ...who, id: postingApplications.id, jobIcon: postings.icon, title: postings.title, summary: postingApplications.summary, day: postingApplications.day, at: postingApplications.submittedAt, status: postingApplications.status, photoId: workPhotos.id, evidenceUrl: postingApplications.evidenceUrl })
      .from(postingApplications).innerJoin(postings, eq(postings.id, postingApplications.postingId)).innerJoin(students, eq(students.id, postingApplications.studentId))
      .leftJoin(workPhotos, eq(workPhotos.applicationId, postingApplications.id))
      .where(and(eq(students.classId, classId), inArray(postingApplications.status, ["submitted", "confirmed"]))).orderBy(desc(postingApplications.submittedAt)),
  ]);
  return [
    ...tasks.map(({ status, ...t }) => ({ ...t, confirmed: status === "confirmed" })),
    ...apps.map(({ status, ...a }) => ({ ...a, job: POSTING_JOB, jobTitle: "일자리 공고", summary: a.summary ?? "", at: a.at ?? new Date(0), friendName: null, confirmed: status === "confirmed" })),
  ].sort((x, y) => y.at.getTime() - x.at.getTime());
}
