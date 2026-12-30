// 업무 사진: 볼 수 있는 사람만 보고, 직업별 포트폴리오에 글과 함께 쌓인다
import assert from "node:assert/strict";
import test from "node:test";
import { openPglite } from "../lib/server/db/client.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { PHOTO } from "../lib/odyssey/config.ts";
import { bulkCreateStudents, createClassWithTeacher, pendingSubmissions, reviewSubmission, setFeature } from "../lib/server/services/teacher.ts";
import { chooseJob, classmates, finishOnboarding, mySubmissions, submitTask } from "../lib/server/services/student.ts";
import { applyPosting, createPosting, jobBoard, pendingApplications, reviewApplication, submitApplication } from "../lib/server/services/life.ts";
import { checkPhoto, deletePhoto, portfolio, readPhoto } from "../lib/server/services/photos.ts";
import { peerQueue } from "../lib/server/services/journey.ts";

const START = "2027-03-08";
const day = (n: number) => addDays(START, n - 1);
const jpeg = (mark: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, mark, 0, 255, 128, 0xff, 0xd9]);

test("사진은 JPEG만, 정해진 크기까지만 받는다", () => {
  assert.ok(checkPhoto(jpeg(1)).ok);
  assert.equal(checkPhoto(new TextEncoder().encode("<svg onload=alert(1)>")).ok, false);
  assert.equal(checkPhoto(new Uint8Array()).ok, false);
  assert.equal(checkPhoto(new Uint8Array(PHOTO.maxBytes + 1)).ok, false);
});

test("사진과 글이 함께 저장되고, 본인·부탁받은 친구·우리 반 선생님만 본다", async () => {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const other = await createClassWithTeacher(db, { classCode: "604", className: "6학년 4반", teacherName: "담임", pin: "1357", startDate: START });
  const made = await bulkCreateStudents(db, classId, [1, 2, 3, 4].map((n) => ({ name: `학생${n}`, number: n })));
  assert.ok(made.ok);
  const [a, b, c] = made.issued.map((s) => s.studentId);
  for (const id of [a, b, c]) { assert.ok((await chooseJob(db, id, id === b ? "designer" : "reporter")).ok); await finishOnboarding(db, id); }
  assert.deepEqual((await classmates(db, a, classId)).map((f) => f.name), ["학생2", "학생3", "학생4"], "첫 로그인 전인 친구도 모두 나옴");

  assert.equal((await submitTask(db, a, { taskKey: "reporter_interview", summary: "인터뷰를 했어요", photo: new Uint8Array([1, 2, 3]), friendId: b }, day(1))).ok, false);
  assert.equal((await mySubmissions(db, a)).length, 0, "사진이 잘못되면 글도 저장하지 않음");
  assert.ok((await submitTask(db, a, { taskKey: "reporter_interview", summary: "인터뷰를 했어요", photo: jpeg(7), friendId: b }, day(1))).ok);
  const photoId = (await mySubmissions(db, a))[0].photoId!;
  assert.equal((await peerQueue(db, b))[0].photoId, photoId);
  assert.deepEqual(new Uint8Array((await readPhoto(db, { role: "student", id: a }, photoId))!), jpeg(7), "올린 그대로");
  assert.ok(await readPhoto(db, { role: "student", id: b }, photoId));
  assert.ok(await readPhoto(db, { role: "teacher", classId }, photoId));
  assert.equal(await readPhoto(db, { role: "student", id: c }, photoId), null, "다른 친구는 못 봄");
  assert.equal(await readPhoto(db, { role: "teacher", classId: other.classId }, photoId), null, "다른 반 선생님은 못 봄");
  assert.equal(await readPhoto(db, { role: "teacher", classId }, "../x"), null);

  // 돌려보낸 기록은 모음에서 빠진다
  assert.ok((await submitTask(db, c, { taskKey: "reporter_interview", summary: "대충 적었어요" }, day(1))).ok);
  const teacher = { id: teacherId, classId };
  const wait = (await pendingSubmissions(db, classId)).find((p) => p.studentName === "학생3")!;
  assert.ok((await reviewSubmission(db, teacher, wait.id, "return", "자세히 적어 주세요", day(1))).ok);

  // 공고: 다시 낼 때 새 사진이 없으면 먼저 낸 사진을 둔다
  assert.ok((await createPosting(db, teacher, { title: "포스터 만들기", description: "포스터 한 장", reward: 150, capacity: 1, worldKey: "help", competencies: { community: 1 } }, day(1))).ok);
  await setFeature(db, classId, b, "job_board", true);
  assert.ok((await applyPosting(db, b, (await jobBoard(db, b, classId, day(1))).open[0].id, day(1))).ok);
  const appId = (await jobBoard(db, b, classId, day(1))).mine[0].application!.id;
  assert.ok((await submitApplication(db, b, appId, { summary: "포스터를 붙였어요", photo: jpeg(9) }, day(1))).ok);
  assert.ok((await reviewApplication(db, teacher, appId, "return", "한 줄 더", day(1))).ok);
  assert.ok((await submitApplication(db, b, appId, { summary: "포스터를 복도에 붙였어요" }, day(1))).ok);
  assert.ok((await pendingApplications(db, classId))[0].photoId);

  const items = await portfolio(db, classId);
  assert.deepEqual(items.map((i) => [i.job, i.name, i.summary, Boolean(i.photoId)]).sort(), [["posting", "학생2", "포스터를 복도에 붙였어요", true], ["reporter", "학생1", "인터뷰를 했어요", true]]);
  assert.equal((await portfolio(db, other.classId)).length, 0);

  assert.equal((await deletePhoto(db, other.classId, photoId)).ok, false);
  assert.ok((await deletePhoto(db, classId, photoId)).ok);
  assert.equal((await portfolio(db, classId)).find((i) => i.job === "reporter")!.photoId, null, "사진만 지우고 글은 남음");
});
