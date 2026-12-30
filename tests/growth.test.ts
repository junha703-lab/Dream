// 3단계: 배지 규칙과 지급, 대표 배지, 역량이 쌓인 과정.
import assert from "node:assert/strict";
import test from "node:test";
import { BADGES, BADGE_INFO, dueBadges, type BadgeStats } from "../lib/odyssey/badges.ts";
import { JOB_WORLDS, POSTING_TEMPLATES } from "../lib/odyssey/config.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { openPglite } from "../lib/server/db/client.ts";
import { bulkCreateStudents, createClassWithTeacher, pendingSubmissions, reviewSubmission, setFeature, settle } from "../lib/server/services/teacher.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { chooseJob, finishOnboarding, getStudent, saveMoney, submitTask, tasksForJob } from "../lib/server/services/student.ts";
import { applyPosting, createPosting, jobBoard, pendingApplications, reviewApplication, submitApplication } from "../lib/server/services/life.ts";
import { openFeatures, syncUnlocks, unlockRows } from "../lib/server/services/progress.ts";
import { badgeStats, competencyStory, markBadgesSeen, myBadges, setDisplayedBadge, unseenBadges, worldCounts } from "../lib/server/services/growth.ts";

const none: BadgeStats = { basicTasksConfirmed: 0, postingsCompleted: 0, postingsByWorld: {}, worldsExperienced: 0, firstSavingDone: false, savings: 0, savingGoalReached: false, communicationPoints: 0, donations: 0, attendedDays: 0, retriedTasks: 0, savingWeeks: 0, interestTimes: 0, rentTimes: 0, friendReviews: 0, reflectionWeeks: 0, secondJobTasks: 0, grownCompetencies: 0 };

test("배지 규칙: 조건 바로 앞에서는 받지 않고, 채우면 받고, 받은 배지는 다시 주지 않는다", () => {
  assert.deepEqual(dueBadges(none, new Set()), []);
  const cases: [Partial<BadgeStats>, Partial<BadgeStats>, string][] = [
    [{ basicTasksConfirmed: 9 }, { basicTasksConfirmed: 10 }, "steady"],
    [{ postingsCompleted: 0 }, { postingsCompleted: 1 }, "first_job"],
    [{ firstSavingDone: false }, { firstSavingDone: true }, "finance"],
    [{ postingsByWorld: { express: 1 } }, { postingsByWorld: { make: 1 } }, "maker"],
    [{ postingsByWorld: { express: 1 } }, { postingsByWorld: { express: 2 } }, "design"],
    [{ communicationPoints: 9 }, { communicationPoints: 10 }, "communication"],
    [{ worldsExperienced: 2 }, { worldsExperienced: 3 }, "explorer"],
    [{ savings: 999 }, { savings: 1000 }, "saving"],
    [{ donations: 1 }, { donations: 2 }, "community"],
    [{ attendedDays: 9 }, { attendedDays: 10 }, "attendance"], [{}, { retriedTasks: 1 }, "retry"], [{ savingWeeks: 2 }, { savingWeeks: 3 }, "habit"], [{}, { interestTimes: 1 }, "interest"],
    [{ rentTimes: 2 }, { rentTimes: 3 }, "citizen"], [{ friendReviews: 2 }, { friendReviews: 3 }, "reviewer"], [{ reflectionWeeks: 2 }, { reflectionWeeks: 3 }, "thinker"],
    [{ secondJobTasks: 4 }, { secondJobTasks: 5 }, "second_job"], [{ grownCompetencies: 5 }, { grownCompetencies: 6 }, "six_powers"],
    [{}, { postingsByWorld: { help: 1 } }, "care"], [{}, { postingsByWorld: { info: 1 } }, "info"], [{}, { postingsByWorld: { organize: 1 } }, "organizer"], [{}, { postingsByWorld: { space: 1 } }, "environment"],
  ];
  // 더 쉬운 배지와 함께 받는 것(도전하는 일꾼·세계 일주·큰 꿈 저금통)과 직업을 바꿔야 받는 것은 따로 본다
  assert.deepEqual([...cases.map((c) => c[2]), "challenger", "world_tour", "big_saver", "new_job"].sort(), [...BADGES].sort(), "모든 배지를 검사");
  assert.deepEqual(dueBadges({ ...none, postingsCompleted: 5 }, new Set()), ["challenger", "first_job"]);
  assert.deepEqual(dueBadges({ ...none, worldsExperienced: 5 }, new Set()), ["explorer", "world_tour"]);
  assert.deepEqual(dueBadges({ ...none, savings: 2000 }, new Set()), ["saving", "big_saver"]);
  for (const [before, after, key] of cases) {
    assert.deepEqual(dueBadges({ ...none, ...before }, new Set()), [], `${key} 직전`);
    assert.deepEqual(dueBadges({ ...none, ...after }, new Set()), [key]);
    assert.deepEqual(dueBadges({ ...none, ...after }, new Set([key])), []);
  }
  assert.deepEqual(dueBadges({ ...none, savings: 100, savingGoalReached: true }, new Set()), ["saving"], "목표를 넘긴 뒤 찾아도 인정");
  for (const key of BADGES) assert.ok(BADGE_INFO[key].requirement({ ...none, savings: 99999, donations: 9 }).current <= BADGE_INFO[key].requirement(none).target);
});

test("예시 공고는 모두 실제 직업 세계에 속하고, 예시만으로 제작·표현·탐험가 배지를 받을 수 있다", () => {
  const known = new Set<string>(JOB_WORLDS.map((w) => w.key));
  for (const t of POSTING_TEMPLATES) assert.ok(known.has(t.worldKey), t.title);
  const worlds = POSTING_TEMPLATES.map((t) => t.worldKey as string);
  assert.ok(worlds.includes("make"));
  assert.ok(worlds.filter((w) => w === "express").length >= 2);
  assert.ok(new Set(worlds).size >= 3);
});

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

test("배지 흐름: 첫 저축·공고 → 배지와 메뉴 → 대표 배지, 다른 학생은 그대로", async () => {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: "603", className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const teacher = { id: teacherId, classId, startDate: START };
  const created = await bulkCreateStudents(db, classId, [{ name: "가가", number: 1 }, { name: "나나", number: 2 }]);
  assert.ok(created.ok);
  const [a, b] = created.issued.map((s) => s.studentId);
  for (const id of [a, b]) { assert.ok((await chooseJob(db, id, "reporter")).ok); await finishOnboarding(db, id); }
  const open = async (id: string) => openFeatures(await unlockRows(db, id));

  const [task] = await tasksForJob(db, "reporter");
  assert.ok((await submitTask(db, a, { taskKey: task.key, summary: "학급 소식을 썼어요" }, day(1))).ok);
  const [sub] = await pendingSubmissions(db, classId);
  assert.ok((await reviewSubmission(db, teacher, sub.id, "confirm", "", day(1))).ok);
  assert.deepEqual(await myBadges(db, a), [], "기본업무만으로는 아직 배지 없음");
  assert.equal((await open(a)).has("badges"), false);

  await syncUnlocks(db, a, 5); // 은행은 늦어도 D5
  assert.ok((await settle(db, teacher, 1, day(5))).ok, "1주차(인턴) 주급날");
  await db.transaction((tx) => applyMoney(tx as unknown as typeof db, { studentId: a, kind: "attendance", cashDelta: 300, memo: "출석" }));
  assert.ok((await saveMoney(db, a, 300, day(5))).ok);
  assert.deepEqual(await myBadges(db, a), [{ key: "finance", day: 5 }]);
  assert.ok((await open(a)).has("badges"), "첫 배지를 받으면 바로 메뉴가 열림");
  assert.deepEqual(await unseenBadges(db, a), ["finance"]);
  await markBadgesSeen(db, a, ["finance"]);
  assert.deepEqual(await unseenBadges(db, a), [], "축하는 한 번만");

  // 서로 다른 세계의 공고 두 개 → 첫 공고·제작·탐험가
  await setFeature(db, classId, a, "job_board", true);
  for (const [title, worldKey, d] of [["불편 해결", "make", 3], ["분리수거", "space", 4]] as const) {
    assert.ok((await createPosting(db, teacher, { title, description: "공고 설명이에요", reward: 200, capacity: 2, worldKey, competencies: { creative_thinking: 1 } }, day(d))).ok);
    const posting = (await jobBoard(db, a, classId, day(d))).open.find((p) => p.title === title)!;
    assert.ok((await applyPosting(db, a, posting.id, day(d))).ok);
    const app = (await jobBoard(db, a, classId, day(d))).mine.find((p) => p.title === title)!.application!;
    assert.ok((await submitApplication(db, a, app.id, { summary: "맡은 공고를 끝냈어요" }, day(d))).ok);
    assert.equal((await myBadges(db, a)).some((x) => x.day === d), false, "확인 전에는 배지를 받지 않음");
    const [pending] = await pendingApplications(db, classId);
    assert.ok((await reviewApplication(db, teacher, pending.id, "confirm", "", day(d))).ok);
  }
  const got = Object.fromEntries((await myBadges(db, a)).map((x) => [x.key, x.day]));
  assert.deepEqual(got, { finance: 5, first_job: 3, maker: 3, explorer: 4, environment: 4 });
  await syncUnlocks(db, a, 9);
  assert.equal((await myBadges(db, a)).length, 5, "다시 계산해도 그대로");
  assert.deepEqual((await worldCounts(db, a)), { tasks: { express: 1 }, postings: { make: 1, space: 1 } });

  // 대표 배지는 받은 것만
  assert.equal((await setDisplayedBadge(db, a, "saving")).ok, false);
  assert.equal((await setDisplayedBadge(db, b, "finance")).ok, false, "친구의 배지는 고를 수 없음");
  assert.ok((await setDisplayedBadge(db, a, "explorer")).ok);
  assert.equal((await getStudent(db, a))?.displayedBadgeKey, "explorer");
  assert.ok((await setDisplayedBadge(db, a, null)).ok);
  assert.equal((await getStudent(db, a))?.displayedBadgeKey, null);

  // 역량이 쌓인 과정
  const story = await competencyStory(db, a);
  assert.deepEqual(story.collaborative_communication, { total: 2, sources: [{ title: task.title, times: 1, points: 2 }] });
  assert.deepEqual(story.creative_thinking.sources.map((s) => s.title).sort(), ["분리수거", "불편 해결"]);

  assert.deepEqual(await myBadges(db, b), [], "다른 학생은 그대로");
  assert.deepEqual(await competencyStory(db, b), {});
  assert.equal((await badgeStats(db, b)).worldsExperienced, 0);

  // 꾸준한 일꾼: 기본업무를 확인받은 횟수로만 센다(열 번째에 한 번)
  const schoolDays = [1, 2, 3, 4, 5, 8, 9, 10, 11, 12];
  for (const [i, d] of schoolDays.entries()) {
    assert.ok((await submitTask(db, b, { taskKey: task.key, summary: "학급 소식을 썼어요" }, day(d))).ok);
    const steady = async () => (await myBadges(db, b)).filter((x) => x.key === "steady");
    assert.deepEqual(await steady(), [], `${i + 1}번째 확인 전`);
    const [mine] = await pendingSubmissions(db, classId);
    assert.ok((await reviewSubmission(db, teacher, mine.id, "confirm", "", day(d))).ok);
    assert.deepEqual(await steady(), i === 9 ? [{ key: "steady", day: 12 }] : [], `${i + 1}번째 확인 뒤`);
  }
});
