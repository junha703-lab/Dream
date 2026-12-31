// 4단계: 마이룸 소품, 캐릭터, 공동체기금.
import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { ROOM_ITEMS, ROOM_SLOTS, checkDonation, checkEquip, checkGoal, checkRoomBuy, isBasicRoomItem, goalReached, nextRoomItems, roomItemsBetween, roomLook } from "../lib/odyssey/world.ts";
import { addDays } from "../lib/odyssey/calendar.ts";
import { openPglite } from "../lib/server/db/client.ts";
import { studentProgress, transactions } from "../lib/server/db/schema.ts";
import { bulkCreateStudents, createClassWithTeacher, openFlags, setFeature, setStudentStatus } from "../lib/server/services/teacher.ts";
import { chooseJob, finishOnboarding, getStudent, saveMoney, withdrawMoney } from "../lib/server/services/student.ts";
import { applyMoney } from "../lib/server/services/money.ts";
import { markLevelSeen, openFeatures, syncUnlocks, unlockRows } from "../lib/server/services/progress.ts";
import { myBadges } from "../lib/server/services/growth.ts";
import { buyRoomItem, communityView, currentGoal, donate, finishGoal, goalParticipation, myRoom, pastGoals, saveGoal, teacherFund, toggleRoomItem, updateAvatar } from "../lib/server/services/world.ts";

test("마이룸 소품: 레벨과 구매, 자리마다 하나, 기본 소품으로 돌아가기", () => {
  const none = new Set<string>();
  assert.equal(checkEquip("plant", 1, none).ok, false);
  assert.ok(checkEquip("plant", 2, none).ok);
  assert.equal(checkEquip("headset", 30, none).ok, false, "멋진 소품은 레벨이 높아도 사야 함");
  assert.ok(checkEquip("headset", 1, new Set(["headset"])).ok);
  assert.equal(checkEquip("castle", 99, none).ok, false);
  assert.equal(checkRoomBuy("headset", 59, none).ok, false);
  assert.ok(checkRoomBuy("headset", 60, none).ok);
  assert.equal(checkRoomBuy("headset", 999, new Set(["headset"])).ok, false, "두 번 사지 않음");
  assert.equal(checkRoomBuy("plant", 999, none).ok, false, "레벨 소품은 팔지 않음");
  assert.ok(ROOM_ITEMS.every((i) => !(i.level > 0 && i.price > 0)), "레벨과 가격 중 하나만");
  assert.ok(ROOM_ITEMS.every((i) => i.price <= 200), "가장 비싼 소품도 200꿈");
  assert.equal(ROOM_ITEMS.filter(isBasicRoomItem).length, 4);
  const basic = roomLook([]);
  assert.deepEqual(basic, { wall: "wall_basic", floor: "floor_basic", desk: "desk_basic", chair: "stool_basic" });
  assert.equal(roomLook([{ slot: "floor", itemKey: "rug" }]).floor, "rug");
  assert.deepEqual(roomLook([{ slot: "wall", itemKey: "rug" }, { slot: "decor", itemKey: "없는것" }]), basic, "맞지 않는 값은 무시");
  assert.deepEqual(nextRoomItems(1).map((i) => i.key), ["lamp", "mirror", "plant"]);
  assert.deepEqual(roomItemsBetween(2, 4).map((i) => i.key), ["laptop", "bookshelf", "ball", "rug", "art_map"]);
  assert.deepEqual(nextRoomItems(15), [], "Lv.15면 레벨 소품은 모두 열림");
  assert.ok(ROOM_ITEMS.every((i) => i.slot in ROOM_SLOTS));
  assert.equal(new Set(ROOM_ITEMS.map((i) => i.key)).size, ROOM_ITEMS.length);
});

test("공동체 목표·기부 검사와 달성 조건", () => {
  const goal = { title: "피구놀이 열기", description: "다 함께 피구를 해요", target: 2000, minDonations: 2 };
  assert.ok(checkGoal(goal).ok);
  for (const bad of [{ title: "피" }, { description: "피구" }, { target: 900 }, { target: 2050 }, { target: NaN }, { minDonations: 0 }, { minDonations: 1.5 }]) assert.equal(checkGoal({ ...goal, ...bad }).ok, false, JSON.stringify(bad));
  assert.ok(checkDonation(300, 300).ok);
  for (const [amount, cash] of [[300, 299], [-100, 500], [150, 500], [NaN, 500], [1000000, 9999999]]) assert.equal(checkDonation(amount, cash).ok, false);
  const base = { target: 1000, total: 1000, minDonations: 2, countsPerActiveStudent: [2, 3] };
  assert.ok(goalReached(base));
  assert.equal(goalReached({ ...base, total: 900 }), false);
  assert.equal(goalReached({ ...base, countsPerActiveStudent: [9, 1] }), false, "한 명이라도 덜 참여하면 아직");
  assert.equal(goalReached({ ...base, countsPerActiveStudent: [] }), false);
});

const START = "2027-03-08"; // 월요일
const day = (n: number) => addDays(START, n - 1);

async function setup(n: number, code = "603") {
  const db = await openPglite();
  const { classId, teacherId } = await createClassWithTeacher(db, { classCode: code, className: "6학년 3반", teacherName: "담임", pin: "1357", startDate: START });
  const created = await bulkCreateStudents(db, classId, Array.from({ length: n }, (_, i) => ({ name: `학생${i + 1}`, number: i + 1 })));
  assert.ok(created.ok);
  const ids = created.issued.map((s) => s.studentId);
  const jobs = ["reporter", "designer", "teacher"];
  for (const [i, id] of ids.entries()) { assert.ok((await chooseJob(db, id, jobs[i])).ok); await finishOnboarding(db, id); }
  return { db, classId, teacherId, ids };
}
const pay = (db: Awaited<ReturnType<typeof openPglite>>, studentId: string, cashDelta: number) => applyMoney(db, { studentId, kind: "adjustment", cashDelta });

test("마이룸: 저축 목표에 닿으면 열리고, 소품은 레벨로 열거나 꿈으로 산다", async () => {
  const { db, ids: [a, b], classId } = await setup(2);
  assert.equal((await toggleRoomItem(db, a, "desk_basic", 12)).ok, false, "열리기 전에는 서버가 막음");
  assert.ok((await updateAvatar(db, a, { hair: "bob", background: "sky" }, 1)).ok, "캐릭터 꾸미기는 첫날부터");
  await syncUnlocks(db, a, 5);
  await pay(db, a, 5000);
  assert.ok((await saveMoney(db, a, 2400, day(3))).ok);
  assert.ok(openFeatures(await unlockRows(db, a)).has("my_room"));

  assert.ok((await toggleRoomItem(db, a, "bookshelf", 12)).ok);
  assert.ok((await toggleRoomItem(db, a, "maker_shelf", 12)).ok);
  assert.equal((await myRoom(db, a, 12)).look.large, "maker_shelf", "같은 자리는 바뀜");
  assert.ok((await toggleRoomItem(db, a, "maker_shelf", 12)).ok);
  assert.equal((await myRoom(db, a, 12)).look.large, undefined, "한 번 더 누르면 치움");
  assert.equal((await toggleRoomItem(db, a, "wall_brick", 12)).ok, false, "Lv.15 전");
  assert.ok((await toggleRoomItem(db, a, "rug", 12)).ok);

  await withdrawMoney(db, a, 2000);
  const cash = (await getStudent(db, a))!.cash;
  assert.equal((await toggleRoomItem(db, a, "digital_desk", 30)).ok, false, "사기 전에는 못 놓음");
  const twice = await Promise.all([buyRoomItem(db, a, "digital_desk"), buyRoomItem(db, a, "digital_desk")]);
  assert.equal(twice.filter((x) => x.ok).length, 1, "두 번 눌러도 한 번만");
  assert.equal((await getStudent(db, a))!.cash, cash - 200);
  const after = await myRoom(db, a, 12);
  assert.equal(after.look.desk, "digital_desk", "사면 바로 놓임"); assert.equal(after.look.floor, "rug");
  assert.ok(after.owned.has("digital_desk"));
  assert.ok((await toggleRoomItem(db, a, "desk_basic", 12)).ok);
  assert.equal((await myRoom(db, a, 12)).look.desk, "desk_basic");
  assert.ok((await toggleRoomItem(db, a, "digital_desk", 12)).ok, "산 소품은 다시 놓을 수 있음");
  assert.equal((await buyRoomItem(db, b, "headset")).ok, false, "마이룸이 열리기 전에는 못 삼");
  assert.deepEqual((await myRoom(db, b, 12)).look, roomLook([]), "다른 학생 방은 그대로");

  assert.equal((await updateAvatar(db, a, { hair: "bob", background: "forest" }, 1)).ok, false, "초록 숲은 2단계부터");
  assert.equal((await updateAvatar(db, a, { hair: "bob;ac=scarf", background: "sky" }, 2)).ok, false, "목도리는 3단계부터");
  assert.ok((await updateAvatar(db, a, { hair: "bob", background: "forest" }, 2)).ok);
  assert.ok((await updateAvatar(db, a, { hair: "bob", background: "forest" }, 1)).ok, "이미 쓰던 배경은 그대로 둘 수 있음");
  assert.equal((await updateAvatar(db, a, { hair: "<script>", background: "forest" }, 6)).ok, false);
  const s = await getStudent(db, a);
  assert.deepEqual([s?.avatarHair, s?.avatarBackground], ["bob", "forest"]);
  await setFeature(db, classId, a, "my_room", false);
  assert.equal((await toggleRoomItem(db, a, "plant", 12)).ok, false, "선생님이 다시 잠그면 막힘");
});

test("공동체기금: 기부 → 원장·배지·성장단계, 모두 참여해야 달성, 다른 반은 못 냄", async () => {
  const { db, classId, ids: [a, b, c] } = await setup(3);
  const input = { title: "피구놀이 열기", description: "다 함께 피구 대회를 열어요", target: 1000, minDonations: 2 };
  assert.ok((await saveGoal(db, classId, input)).ok);
  const goal = (await currentGoal(db, classId))!;
  for (const id of [a, b, c]) await pay(db, id, 2000);
  assert.equal((await donate(db, a, goal.id, 500, day(20))).ok, false, "열리기 전에는 서버가 막음");
  for (const id of [a, b, c]) await syncUnlocks(db, id, 24);

  assert.equal((await donate(db, a, goal.id, 150, day(24))).ok, false);
  for (let i = 0; i < 2; i += 1) { const r = await donate(db, a, goal.id, 500, day(24)); assert.ok(r.ok && !r.achieved); }
  assert.equal((await getStudent(db, a))?.cash, 1000);
  const ledger = await db.select().from(transactions).where(eq(transactions.studentId, a));
  assert.equal(ledger.filter((t) => t.kind === "donation" && t.cashDelta === -500).length, 2);
  assert.ok((await myBadges(db, a)).some((x) => x.key === "community"), "두 번 참여 → 공동체 기여 배지");
  const [p] = await db.select().from(studentProgress).where(eq(studentProgress.studentId, a));
  assert.deepEqual([p.donationCount, p.totalDonation, p.growthStage], [2, 1000, 1], "단계는 기부가 아니라 레벨로 오른다");

  const view = await communityView(db, b, classId);
  assert.deepEqual([view.goal?.total, view.goal?.joined, view.goal?.members, view.myTimes], [1000, 1, 3, 0]);
  assert.ok(!JSON.stringify(view).includes("학생1"), "친구 이름은 싣지 않음");

  // 금액은 찼지만 모두 참여해야 한다
  await donate(db, b, goal.id, 100, day(24));
  const second = await donate(db, b, goal.id, 100, day(24));
  assert.ok(second.ok && !second.achieved);
  assert.deepEqual((await goalParticipation(db, classId, goal.id)).map((x) => [x.times, x.amount]), [[2, 1000], [2, 200], [0, 0]]);
  // 같은 DB의 다른 반 학생
  const other = await createClassWithTeacher(db, { classCode: "604", className: "6학년 4반", teacherName: "담임", pin: "1357", startDate: START });
  const made = await bulkCreateStudents(db, other.classId, [{ name: "옆반", number: 1 }]);
  assert.ok(made.ok);
  const x = made.issued[0].studentId;
  await pay(db, x, 1000); await syncUnlocks(db, x, 22);
  assert.equal((await donate(db, x, goal.id, 100, day(24))).ok, false, "다른 반 목표에는 못 보탬");
  assert.equal((await getStudent(db, x))?.cash, 1000);
  assert.equal((await finishGoal(db, other.classId, goal.id)).ok, false);

  // 전학 간 학생의 계정을 멈추면 남은 학생 기준으로 달성
  assert.ok((await setStudentStatus(db, classId, c, "disabled")).ok);
  assert.equal((await currentGoal(db, classId))?.status, "achieved");
  assert.equal((await openFlags(db, classId)).filter((f) => f.kind === "goal_achieved").length, 1);
  assert.equal((await donate(db, a, goal.id, 100, day(23))).ok, false, "이룬 목표에는 더 못 냄");
  assert.equal((await getStudent(db, a))?.cash, 1000, "돈도 그대로");

  // 다음 목표, 고치기, 직접 마무리
  const created = await saveGoal(db, classId, { ...input, title: "영화 보기", target: 5000 });
  assert.ok(created.ok && created.created);
  const edited = await saveGoal(db, classId, { ...input, title: "영화의 날", target: 4000 });
  assert.ok(edited.ok && !edited.created);
  const now = (await currentGoal(db, classId))!;
  assert.deepEqual([now.title, now.total, now.status], ["영화의 날", 0, "active"]);
  assert.ok((await finishGoal(db, classId, now.id)).ok);
  assert.equal((await pastGoals(db, classId)).length, 2);
});

test("마지막 참여로 목표가 바로 이뤄진다", async () => {
  const { db, classId, ids } = await setup(2);
  assert.ok((await saveGoal(db, classId, { title: "보드게임", description: "보드게임을 함께 해요", target: 1000, minDonations: 1 })).ok);
  const goal = (await currentGoal(db, classId))!;
  for (const id of ids) { await pay(db, id, 1000); await syncUnlocks(db, id, 24); }
  const first = await donate(db, ids[0], goal.id, 500, day(24));
  const last = await donate(db, ids[1], goal.id, 500, day(24));
  assert.ok(first.ok && !first.achieved);
  assert.ok(last.ok && last.achieved);
});

test("선생님이 기금에 넣은 돈은 금액에만 더해지고, 이루기 전에는 뺄 수 있다", async () => {
  const { db, classId, ids } = await setup(2);
  for (const id of ids) { await pay(db, id, 1000); await syncUnlocks(db, id, 24); }
  assert.ok((await saveGoal(db, classId, { title: "보드게임", description: "보드게임을 함께 해요", target: 1000, minDonations: 1 })).ok);
  const goal = (await currentGoal(db, classId))!;
  const give = (n: number, take = false, cls = classId) => teacherFund(db, cls, goal.id, n, take);
  assert.equal((await give(500, false, crypto.randomUUID())).ok, false, "다른 반 기금에는 못 넣음");
  for (const bad of [0, -100, 150, 0.5, Number.NaN, 100_100]) assert.equal((await give(bad)).ok, false, String(bad));
  assert.deepEqual(await give(1000), { ok: true, achieved: false }, "금액이 차도 모두 참여해야 이룸");
  const now = (await currentGoal(db, classId))!;
  assert.deepEqual([now.total, now.teacherAmount, now.joined], [1000, 1000, 0]);
  assert.equal((await give(1100, true)).ok, false, "넣은 것보다 많이 뺄 수 없음");
  assert.ok((await give(300, true)).ok);
  assert.equal((await currentGoal(db, classId))!.total, 700);
  for (const id of ids) await donate(db, id, goal.id, 100, day(24));
  assert.equal((await currentGoal(db, classId))!.status, "active");
  assert.deepEqual(await give(300), { ok: true, achieved: true }, "모두 참여한 뒤 선생님 돈으로 금액이 차면 이룸");
  assert.equal((await give(100)).ok, false, "이룬 목표에는 더 못 넣음");
  assert.equal((await give(100, true)).ok, false, "이룬 목표에서는 못 뺌");
});

test("캐릭터 소품·배경은 성장단계마다 새로 열린다", async () => {
  const { AVATAR_BACKGROUND, AVATAR_PARTS, accessoryStage, backgroundStage } = await import("../lib/odyssey/world.ts");
  const bg = Object.keys(AVATAR_BACKGROUND).map(backgroundStage), ac = Object.keys(AVATAR_PARTS.ac.options).map(accessoryStage);
  for (let stage = 1; stage <= 6; stage += 1) { assert.equal(bg.filter((s) => s === stage).length, 2); assert.ok(ac.includes(stage)); }
  assert.equal(backgroundStage("sky"), 1); assert.equal(accessoryStage("none"), 1);
});

test("머리 모양은 성별마다 다르게 고르고, 성별을 바꾸면 맞는 모양으로 바뀐다", async () => {
  const { DEFAULT_LOOK, HAIR_BY_GENDER, encodeLook, normalizeLook, withGender } = await import("../lib/odyssey/world.ts");
  const keys = (ge: string) => HAIR_BY_GENDER[ge].map((h) => h.key);
  assert.ok(keys("boy").includes("shaggy") && !keys("boy").includes("wave"));
  assert.ok(keys("girl").includes("wave") && keys("girl").includes("long") && !keys("girl").includes("shaggy"));
  for (const ge of ["boy", "girl"]) for (const hair of keys(ge)) assert.ok(normalizeLook(encodeLook({ ...DEFAULT_LOOK, ge, hair })), hair);
  assert.equal(withGender({ ...DEFAULT_LOOK, hair: "shaggy" }, "girl").hair, "long");
  assert.equal(withGender({ ...DEFAULT_LOOK, hair: "short" }, "girl").hair, "short", "둘 다 있는 모양은 그대로");
});

test("캐릭터 모습: 예전 값도 읽고, 기본값은 줄여 저장, 모르는 값은 거절", async () => {
  const { parseLook, encodeLook, normalizeLook, DEFAULT_LOOK } = await import("../lib/odyssey/world.ts");
  assert.deepEqual(parseLook("bob"), { ...DEFAULT_LOOK, hair: "bob" });
  assert.equal(parseLook("<x>").hair, "short");
  assert.equal(parseLook("bob;hc=nope;ey=smile").ey, "smile");
  assert.equal(encodeLook({ ...DEFAULT_LOOK, hair: "long", ac: "glasses" }), "long;ac=glasses");
  assert.equal(normalizeLook("ponytail;ou=navy;hc=brown"), "ponytail;hc=brown;ou=navy");
  assert.equal(normalizeLook("bob;hc=short"), null);
  assert.equal(parseLook("bob").ge, "boy", "예전에 저장한 모습도 그대로 읽힘");
  assert.equal(normalizeLook("wave;ac=parrot;ge=girl"), "wave;ge=girl;ac=parrot");
  assert.equal(normalizeLook("wave;ge=robot"), null);
  assert.equal(normalizeLook("bob;ey=smile;ey=round"), null);
  assert.equal(normalizeLook("bob;hc=brown=1"), null);
  assert.equal(normalizeLook("bob;hc=dark"), "bob");
});

test("레벨업 축하: 본 레벨은 낮아지지 않는다", async () => {
  const { db, ids: [a, b] } = await setup(2);
  assert.equal((await getStudent(db, a))?.levelSeen, 1);
  await markLevelSeen(db, a, 4);
  await markLevelSeen(db, a, 2);
  assert.equal((await getStudent(db, a))?.levelSeen, 4);
  assert.equal((await getStudent(db, b))?.levelSeen, 1, "다른 학생은 그대로");
});
