"use server";
// 서버 액션. 모든 액션은 쿠키 세션으로 사용자를 다시 확인한다. 화면이 보낸 ID를 믿지 않는다.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/server/db/client.ts";
import { changeStudentPin, endSession, loginStudent, loginTeacher } from "@/lib/server/services/auth.ts";
import { changeMyJob, chooseJob, finishOnboarding, saveMoney, submitTask, withdrawMoney } from "@/lib/server/services/student.ts";
import { markLevelSeen, markUnlocksSeen, openFeatures, unlockRows } from "@/lib/server/services/progress.ts";
import { deleteTemplate, openFromTemplate, reviewAsFriend, savePostingAsTemplate, saveReflection, saveTemplate, setSalaries } from "@/lib/server/services/journey.ts";
import { markBadgesSeen, setDisplayedBadge } from "@/lib/server/services/growth.ts";
import { buyRoomItem, donate, finishGoal, saveGoal, teacherFund, toggleRoomItem, updateAvatar } from "@/lib/server/services/world.ts";
import {
  bulkCreateStudents, changeStudentJob, deleteStudent, resetStudentPin, resolveFlag, resolveFlagsOfKind, reviewSubmission, setClassName, setFeature, setTester,
  setStageOverride, setStartDate, setStudentStatus, settle, type IssuedPin,
} from "@/lib/server/services/teacher.ts";
import { clearSessionCookie, requireStudent, requireTeacher, schoolNow, sessionToken, setSessionCookie, studentGate } from "@/lib/server/session.ts";
import { parseRoster } from "@/lib/roster.ts";
import {
  addTeacherSeat, applyPosting, assignSeat, cancelApplication, classSeats, cancelSeatRequest, createPosting, createSeats, deleteSeat, replaceSeatsWithLayout, requestSeat, reviewApplication,
  reviewSeatRequest, setPostingStatus, setSeatKind, submitApplication, changeSeats,
} from "@/lib/server/services/life.ts";
import { createFirstClass, resetTeacherPin } from "@/lib/server/services/setup.ts";
import { endTimeouts, giveSafeWeekBonus, recordConduct } from "@/lib/server/services/conduct.ts";
import { isBillOp, payBill } from "@/lib/server/services/bills.ts";
import { iconText } from "@/lib/odyssey/shop.ts";
import { buyItem, markGiven, refundOrder, saveItem, setItemActive } from "@/lib/server/services/shop.ts";
import { chooseTodayGame, saveGame, setGameActive } from "@/lib/server/services/game.ts";
import { sendPostings } from "@/lib/server/services/drafts.ts";
import { deletePhoto } from "@/lib/server/services/photos.ts";
import { swapTask } from "@/lib/server/services/tasks.ts";
import { CONDUCT } from "@/lib/odyssey/conduct.ts";
import { growthStage, heroLevel, heroXp } from "@/lib/odyssey/hero.ts";
import { generateSeats, parseSeatLines } from "@/lib/odyssey/life.ts";
import { parseLayout } from "@/lib/odyssey/seat-layout.ts";
import { cancelAttendance, checkIn } from "@/lib/server/services/attendance.ts";
import { roomFor } from "@/lib/odyssey/life.ts";
import { COMPETENCIES, ECONOMY, POSTING_TEMPLATES, SEAT_KINDS, josa } from "@/lib/odyssey/config.ts";

export type FormState = { ok?: boolean; message?: string; redirect?: string };

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const db = await getDb();
  const input = { classCode: text(form, "classCode"), name: text(form, "name"), pin: text(form, "pin") };
  const result = text(form, "role") === "teacher" ? await loginTeacher(db, input) : await loginStudent(db, input);
  if (!result.ok) return { ok: false, message: result.message };
  await setSessionCookie(result.token);
  return { ok: true, redirect: result.role === "teacher" ? "/t" : result.firstLogin ? "/pin" : "/s" };
}

export async function firstSetupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const result = await createFirstClass(await getDb(), {
    classCode: text(form, "classCode"), className: text(form, "className"), teacherName: text(form, "teacherName"), pin: text(form, "pin"), confirm: text(form, "confirm"),
  });
  if (!result.ok) return { ok: false, message: result.message };
  redirect("/");
}

export async function resetTeacherPinAction(_prev: FormState, form: FormData): Promise<FormState> {
  const result = await resetTeacherPin(await getDb(), { teacherId: text(form, "teacherId"), pin: text(form, "pin"), confirm: text(form, "confirm") });
  return result.ok ? { ok: true, message: "새 PIN으로 바꿨어요." } : { ok: false, message: result.message };
}

export async function logoutAction(): Promise<void> {
  const db = await getDb();
  await endSession(db, await sessionToken());
  await clearSessionCookie();
  redirect("/");
}

export async function changePinAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student } = await requireStudent("pin");
  const result = await changeStudentPin(db, student.id, text(form, "pin"), text(form, "confirm"));
  if (!result.ok) return { ok: false, message: result.message };
  redirect("/welcome");
}

export async function chooseJobAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student } = await requireStudent("welcome");
  const result = await chooseJob(db, student.id, text(form, "jobCode"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/welcome");
  return { ok: true };
}

/** 5주차 새 직업 찾기 */
export async function changeMyJobAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await studentGate();
  const result = await changeMyJob(db, student.id, text(form, "jobCode"), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  redirect("/s");
}

export async function finishOnboardingAction(): Promise<void> {
  const { db, student } = await requireStudent("welcome");
  await finishOnboarding(db, student.id);
  redirect("/s");
}

/** 기록에 붙인 사진 파일. 없으면 null */
async function photoOf(form: FormData): Promise<Uint8Array | null> {
  const file = form.get("photo");
  return file instanceof File && file.size > 0 ? new Uint8Array(await file.arrayBuffer()) : null;
}

export async function deletePhotoAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await deletePhoto(db, teacher.classId, text(form, "photoId"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "사진을 지웠어요." };
}

export async function submitTaskAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const friend = text(form, "friendId") === "teacher" ? "" : text(form, "friendId");
  const result = await submitTask(db, student.id, { taskKey: text(form, "taskKey"), summary: text(form, "summary"), photo: await photoOf(form), friendId: friend }, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: friend ? "기록했어요! 친구가 확인하면 완료돼요." : "기록했어요! 선생님이 확인하면 완료돼요." };
}

export async function bankAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const amount = Number(text(form, "amount"));
  const result = text(form, "kind") === "withdraw" ? await withdrawMoney(db, student.id, amount) : await saveMoney(db, student.id, amount, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: text(form, "kind") === "withdraw" ? `${amount.toLocaleString()}꿈을 찾았어요.` : `${amount.toLocaleString()}꿈을 저축했어요.` };
}

export async function markUnlocksSeenAction(badges: string[] = []): Promise<void> {
  const { db, student } = await requireStudent("app");
  await markUnlocksSeen(db, student.id);
  await markBadgesSeen(db, student.id, Array.isArray(badges) ? badges.map(String).slice(0, 20) : []);
  revalidatePath("/s", "layout");
}

/** 화면이 보여 준 레벨까지만 본 것으로 남긴다. 실제 레벨보다 높은 값은 믿지 않는다 */
export async function markLevelSeenAction(level: number): Promise<void> {
  const { db, student, progress } = await studentGate();
  const now = heroLevel(heroXp(progress)).level;
  await markLevelSeen(db, student.id, Math.min(now, Math.max(1, Math.floor(Number(level)) || 1)));
  revalidatePath("/s", "layout");
}

export async function displayBadgeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student } = await requireStudent("app");
  if (!openFeatures(await unlockRows(db, student.id)).has("badges")) return { ok: false, message: "지금은 배지가 잠겨 있어요." };
  const result = await setDisplayedBadge(db, student.id, text(form, "badge") || null);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true };
}

// ── 4단계: 마이룸·캐릭터·공동체기금 (학생) ─────────────

export async function roomAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, progress } = await studentGate();
  const result = await toggleRoomItem(db, student.id, text(form, "item"), heroLevel(heroXp(progress)).level);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true };
}

export async function buyRoomItemAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student } = await requireStudent("app");
  const result = await buyRoomItem(db, student.id, text(form, "item"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true };
}

export async function avatarAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, progress } = await studentGate();
  const stage = student.stageOverride ?? growthStage(progress);
  const result = await updateAvatar(db, student.id, { hair: text(form, "hair"), background: text(form, "background") }, stage);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: "내 모습을 저장했어요." };
}

export async function donateAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const amount = Number(text(form, "amount"));
  const result = await donate(db, student.id, text(form, "goalId"), amount, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: result.achieved ? "우리 반 목표를 이뤘어요! 🎉" : `${amount.toLocaleString()}꿈을 보탰어요. 고마워요!` };
}

// ── 5단계: 친구 확인·이번 주 생각 (학생) ──────────────

export async function friendReviewAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const decision = text(form, "decision") === "return" ? "return" : "confirm";
  const result = await reviewAsFriend(db, student.id, text(form, "submissionId"), decision, text(form, "feedback"), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: decision === "confirm" ? "확인했어요." : "다시 해 보라고 알려 줬어요." };
}

export async function reflectionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const result = await saveReflection(db, student.id, text(form, "body"), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: "이번 주 생각을 남겼어요." };
}

// ── 5단계: 주급·공고 템플릿 (교사) ────────────────────

export async function salaryAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const input = Object.fromEntries([...form.entries()].filter(([key]) => key.startsWith("salary:")).map(([key, value]) => [key.slice(7), Number(value)]));
  const result = await setSalaries(db, teacher.classId, input);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "주급을 저장했어요. 다음 정산부터 적용돼요." };
}

/** 공고를 받을 학생으로 고른 id들. 비어 있으면 모두에게 */
const targets = (form: FormData) => form.getAll("target").map(String);

export async function templateAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const op = text(form, "op"); const id = text(form, "id");
  const result = op === "save" ? await savePostingAsTemplate(db, teacher.classId, id) : op === "delete" ? await deleteTemplate(db, teacher.classId, id) : await openFromTemplate(db, teacher, id, today, targets(form));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: op === "save" ? "템플릿으로 저장했어요." : op === "delete" ? "템플릿을 지웠어요." : "공고를 열었어요." };
}

// ── 4단계: 공동체 목표 (교사) ─────────────────────────

export async function saveGoalAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await saveGoal(db, teacher.classId, { title: text(form, "title"), description: text(form, "description"), target: Number(text(form, "target")), minDonations: Number(text(form, "minDonations")) });
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: result.achieved ? "저장했어요. 조건이 모두 채워져 목표를 이뤘어요!" : result.created ? "우리 반 목표를 정했어요." : "목표를 고쳤어요." };
}

export async function teacherFundAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const amount = Number(text(form, "amount"));
  const take = text(form, "op") === "take";
  const result = await teacherFund(db, teacher.classId, text(form, "goalId"), amount, take);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: result.achieved ? "우리 반 목표를 이뤘어요! 🎉" : `${amount.toLocaleString("ko-KR")}꿈을 ${take ? "뺐어요" : "기금에 넣었어요"}.` };
}

export async function finishGoalAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await finishGoal(db, teacher.classId, text(form, "goalId"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "목표 달성으로 마무리했어요." };
}

// ── 교사 ──────────────────────────────────────────────

export async function setStartDateAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const value = text(form, "startDate");
  const result = await setStartDate(db, teacher.classId, value || null);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: value ? "항해 시작일을 정했어요." : "시작일을 지웠어요." };
}

export async function setClassNameAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await setClassName(db, teacher.classId, text(form, "name"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "학급 이름을 바꿨어요." };
}

export type IssueState = FormState & { issued?: IssuedPin[]; skipped?: string[] };

export async function bulkCreateAction(_prev: IssueState, form: FormData): Promise<IssueState> {
  const { db, teacher } = await requireTeacher();
  const { rows, invalid } = parseRoster(text(form, "roster"));
  if (!rows.length) return { ok: false, message: invalid.length ? `읽을 수 없는 줄: ${invalid.slice(0, 3).join(" / ")}` : "학생 명단을 입력해 주세요." };
  const result = await bulkCreateStudents(db, teacher.classId, rows);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  const skipped = [...result.skipped.map((s) => `${s.number}번 ${s.name}(${s.reason})`), ...invalid.map((line) => `"${line}"(읽을 수 없음)`)];
  return { ok: true, message: `${result.issued.length}명의 계정을 만들었어요.`, issued: result.issued, skipped };
}

export async function resetPinAction(_prev: IssueState, form: FormData): Promise<IssueState> {
  const { db, teacher } = await requireTeacher();
  const result = await resetStudentPin(db, teacher.classId, text(form, "studentId"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: `${result.issued.name} 학생의 임시 PIN을 새로 만들었어요.`, issued: [result.issued] };
}

export async function studentAdminAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, voyage } = await requireTeacher();
  const studentId = text(form, "studentId");
  const op = text(form, "op");
  let result: { ok: boolean; message?: string };
  if (op === "status") result = await setStudentStatus(db, teacher.classId, studentId, text(form, "value") === "disabled" ? "disabled" : "active");
  else if (op === "feature") result = await setFeature(db, teacher.classId, studentId, text(form, "feature"), text(form, "value") === "open");
  else if (op === "tester") result = await setTester(db, teacher.classId, studentId, text(form, "value") === "on", voyage.day);
  else if (op === "stage") result = await setStageOverride(db, teacher.classId, studentId, text(form, "value") ? Number(text(form, "value")) : null);
  else if (op === "job") result = await changeStudentJob(db, teacher.classId, studentId, text(form, "value") || null, voyage.day);
  else result = { ok: false, message: "지원하지 않는 요청이에요." };
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "반영했어요." };
}

/** 학생 계정 완전히 지우기. 지우면 이 학생 화면이 없어지므로 학생 계정 목록으로 보낸다 */
export async function deleteStudentAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await deleteStudent(db, teacher.classId, text(form, "studentId"), text(form, "name"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  redirect("/t/accounts");
}

export async function reviewAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const decision = text(form, "decision") === "return" ? "return" : "confirm";
  const ids = form.getAll("submissionId").map(String);
  let done = 0; let lastError = "";
  for (const id of ids) {
    const r = await reviewSubmission(db, teacher, id, decision, text(form, "feedback"), today);
    if (r.ok) done += 1; else lastError = r.message;
  }
  revalidatePath("/t", "layout");
  if (!done) return { ok: false, message: lastError || "처리할 제출을 골라 주세요." };
  return { ok: true, message: decision === "confirm" ? `${done}건을 확인했어요.` : "돌려보냈어요." };
}

/** 거의 고르지 않는 업무를 쉬는 후보와 바꾼다 */
export async function swapTaskAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await swapTask(db, teacher.classId, text(form, "out"), text(form, "in"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: `‘${result.out}’ 대신 ‘${result.in}’을(를) 넣었어요.` };
}

export async function settleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const week = Number(text(form, "week"));
  const result = await settle(db, teacher, week, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: `정산했어요. 주급 ${result.paid}명${result.flagged ? `, 확인할 일 ${result.flagged}건` : ""}.` };
}

export async function resolveFlagKindAction(form: FormData): Promise<void> {
  const { db, teacher } = await requireTeacher();
  await resolveFlagsOfKind(db, teacher.classId, text(form, "kind"));
  revalidatePath("/t", "layout");
}

export async function resolveFlagAction(form: FormData): Promise<void> {
  const { db, teacher } = await requireTeacher();
  await resolveFlag(db, teacher.classId, text(form, "flagId"));
  revalidatePath("/t", "layout");
}

// ── 출석 ───────────────────────────────────────────

export async function checkInAction(): Promise<FormState> {
  const { db, student } = await requireStudent("app");
  const result = await checkIn(db, student.id, schoolNow());
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: `출석했어요! +${result.reward}꿈` };
}

export async function cancelAttendanceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const result = await cancelAttendance(db, teacher.classId, text(form, "studentId"), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "출석을 취소하고 꿈을 되돌렸어요." };
}

// ── 2단계: 자리·공고 (학생) ───────────────────────────

export async function requestSeatAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const result = text(form, "op") === "cancel" ? await cancelSeatRequest(db, student.id) : await requestSeat(db, student.id, text(form, "seatId"), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: text(form, "op") === "cancel" ? "신청을 취소했어요." : `자리를 신청했어요. 선생님이 확인하면 자리 바꾸는 날에 옮겨 앉아요. 선점비 ${ECONOMY.seatClaimFee.toLocaleString("ko-KR")}꿈은 그날 나가고, 미리 냈으면 또 나가지 않아요.` };
}

/** 주거비·선점비를 학생이 직접 낸다 */
export async function payBillAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const op = text(form, "op");
  if (!isBillOp(op)) return { ok: false, message: "지원하지 않는 요청이에요." };
  const result = await payBill(db, student.id, op, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: op === "fee_back" ? "선점비를 돌려받았어요." : "냈어요!" };
}

export async function postingAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const op = text(form, "op");
  const result = op === "apply" ? await applyPosting(db, student.id, text(form, "postingId"), today)
    : op === "cancel" ? await cancelApplication(db, student.id, text(form, "applicationId"))
    : op === "submit" ? await submitApplication(db, student.id, text(form, "applicationId"), { summary: text(form, "summary"), photo: await photoOf(form) }, today)
    : { ok: false as const, message: "지원하지 않는 요청이에요." };
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: op === "apply" ? "지원했어요! 맡은 일을 해 보고 결과를 제출해요." : op === "cancel" ? "이 공고를 그만뒀어요." : "제출했어요. 선생님이 확인하면 보수가 들어와요." };
}

// ── 2단계: 자리·공고 (교사) ───────────────────────────

export async function createSeatsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  let list;
  if (text(form, "mode") === "lines") {
    const parsed = parseSeatLines(text(form, "lines"));
    if (parsed.invalid.length) return { ok: false, message: `읽을 수 없거나 겹치는 줄: ${parsed.invalid.slice(0, 3).join(" / ")}` };
    list = parsed.seats;
  } else {
    const existing = new Set((await classSeats(db, teacher.classId)).map((s) => s.label));
    list = generateSeats(Object.fromEntries(Object.keys(SEAT_KINDS).map((k) => [k, Number(text(form, k))])), existing);
  }
  const result = await createSeats(db, teacher.classId, list);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: `자리 ${result.created}개를 만들었어요.${result.skipped.length ? ` (이미 있는 이름 ${result.skipped.length}개는 건너뜀)` : ""}` };
}

export async function seatLayoutAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const parsed = parseLayout(text(form, "cells"));
  if (!parsed.ok) return { ok: false, message: parsed.message };
  const result = await replaceSeatsWithLayout(db, teacher.classId, parsed.cells);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: `배치도대로 자리 ${result.created}개를 만들었어요. 아래에서 학생을 앉혀 주세요.` };
}

export async function teacherSeatAction(): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await addTeacherSeat(db, teacher.classId);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: "선생님 옆자리를 놓았어요." };
}

export async function seatAdminAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const seatId = text(form, "seatId");
  const op = text(form, "op");
  const result = op === "assign" ? await assignSeat(db, teacher.classId, seatId, text(form, "studentId") || null)
    : op === "kind" ? await setSeatKind(db, teacher.classId, seatId, text(form, "kind"))
    : op === "delete" ? await deleteSeat(db, teacher.classId, seatId)
    : { ok: false as const, message: "지원하지 않는 요청이에요." };
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "반영했어요." };
}

export async function changeSeatsAction(): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const result = await changeSeats(db, teacher.classId, teacher.startDate, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: `자리를 바꿨어요.${result.moved ? ` 선점 ${result.moved}명을 옮기고,` : ""} 무작위로 ${result.placed}명을 앉혔어요.${result.returned ? ` 선점비가 모자라거나 자리가 차서 못 옮긴 신청은 ${result.returned}건이에요.` : ""}${result.kept ? ` 선점한 ${result.kept}명은 그대로예요.` : ""}${result.unseated ? ` 자리가 모자라 ${result.unseated}명은 자리가 없어요.` : ""}` };
}

export async function seatRequestReviewAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const approve = text(form, "decision") === "approve";
  const result = await reviewSeatRequest(db, teacher.classId, text(form, "requestId"), approve);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: approve ? "확인했어요. 자리 바꾸는 날에 옮겨요." : "신청을 돌려보냈어요." };
}

/** 뽑은 초안 가운데 선생님이 고른 것만 공고로 보낸다 */
export async function sendPostingsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const result = await sendPostings(db, teacher, form.getAll("task").map(String), Number(text(form, "reward")), today, targets(form));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: `공고 ${result.sent}개를 보냈어요.` };
}

export async function createPostingAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const template = text(form, "template");
  let input;
  if (template !== "") {
    const t = POSTING_TEMPLATES[Number(template)];
    if (!t) return { ok: false, message: "예시를 다시 골라 주세요." };
    input = { ...t, competencies: { ...t.competencies } as Record<string, number>, capacity: roomFor(t.capacity, targets(form)) };
  } else {
    const keys = form.getAll("competency").map(String).filter((k) => COMPETENCIES.some((c) => c.key === k));
    input = { title: text(form, "title"), description: text(form, "description"), icon: text(form, "icon") || "🧭", reward: Number(text(form, "reward")), capacity: Number(text(form, "capacity")), worldKey: text(form, "worldKey"),
      competencies: Object.fromEntries(keys.map((k) => [k, 1])) };
  }
  const result = await createPosting(db, teacher, input, today, targets(form));
  if (!result.ok) return { ok: false, message: result.message };
  const saved = text(form, "saveTemplate") ? await saveTemplate(db, teacher.classId, input) : null;
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: `"${input.title}" 공고를 열었어요.${saved ? (saved.ok ? " 템플릿으로도 저장했어요." : ` 템플릿은 저장하지 못했어요: ${saved.message}`) : ""}` };
}

export async function postingStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const status = text(form, "status") === "open" ? "open" : "closed";
  const result = await setPostingStatus(db, teacher.classId, text(form, "postingId"), status, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: status === "open" ? "다시 열었어요." : "마감했어요." };
}

export async function reviewApplicationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const decision = text(form, "decision") === "return" ? "return" : "confirm";
  const ids = form.getAll("applicationId").map(String);
  let done = 0; let lastError = "";
  for (const id of ids) {
    const r = await reviewApplication(db, teacher, id, decision, text(form, "feedback"), today);
    if (r.ok) done += 1; else lastError = r.message;
  }
  revalidatePath("/t", "layout");
  if (!done) return { ok: false, message: lastError || "처리할 제출을 골라 주세요." };
  return { ok: true, message: decision === "confirm" ? `${done}건을 확인하고 보수를 보냈어요.` : "돌려보냈어요." };
}

// ── 생활 규칙 ───────────────────────────────────────

export async function recordConductAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const action = text(form, "action");
  if (action !== "note" && action !== "fine" && action !== "seat") return { ok: false, message: "무엇을 할지 골라 주세요." };
  const result = await recordConduct(db, teacher.classId, {
    studentId: text(form, "studentId"), behavior: text(form, "behavior"), action, memo: text(form, "memo"),
    amount: Number(text(form, "amount")), seatId: text(form, "seatId"),
  }, today);
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return result.ok ? { ok: true, message: result.message } : { ok: false, message: result.message };
}

export async function endTimeoutAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const n = await endTimeouts(db, teacher.classId, { studentId: text(form, "studentId") });
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return n ? { ok: true, message: "원래 자리로 돌려보냈어요." } : { ok: false, message: "이미 돌아간 학생이에요." };
}

export async function safeWeekBonusAction(): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const result = await giveSafeWeekBonus(db, teacher.classId, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  revalidatePath("/s", "layout");
  return { ok: true, message: `${result.week}주차 안전한 한 주! ${result.given}명에게 ${CONDUCT.safeWeekBonus}꿈씩 줬어요.` };
}

// ── 꿈 상점 ──────────────────────────────────────────

export async function buyShopItemAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const result = await buyItem(db, student.id, text(form, "itemId"), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  revalidatePath("/t/shop");
  return { ok: true, message: `${iconText(result.icon)} ${josa(result.name, "을", "를")} 꿈보따리에 담았어요! 선생님께 교환권을 보여 주고 받아요.` };
}

const shopInput = (form: FormData) => ({
  name: text(form, "name"), icon: text(form, "icon"), description: text(form, "description"),
  price: Number(text(form, "price")), stock: Number(text(form, "stock")), weeklyLimit: Number(text(form, "weeklyLimit")),
});

export async function saveShopItemAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const itemId = text(form, "itemId") || null;
  const result = await saveItem(db, teacher.classId, itemId, shopInput(form));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t/shop");
  revalidatePath("/s", "layout");
  return { ok: true, message: itemId ? "상품을 고쳤어요." : "상품을 진열했어요." };
}

export async function toggleShopItemAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const active = text(form, "active") === "1";
  const result = await setItemActive(db, teacher.classId, text(form, "itemId"), active);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t/shop");
  revalidatePath("/s", "layout");
  return { ok: true, message: active ? "다시 팔아요." : "판매를 멈췄어요." };
}

export async function giveShopOrdersAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const ids = form.getAll("orderId").map(String).filter(Boolean);
  const n = await markGiven(db, teacher.classId, ids);
  revalidatePath("/t/shop");
  revalidatePath("/s", "layout");
  return n ? { ok: true, message: `${n}개를 건넸다고 표시했어요.` } : { ok: false, message: "건넬 구매를 골라 주세요." };
}

export async function refundShopOrderAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const result = await refundOrder(db, teacher.classId, text(form, "orderId"));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t/shop");
  revalidatePath("/s", "layout");
  return { ok: true, message: `${result.name} 구매를 취소하고 꿈을 돌려줬어요.` };
}

// ── 오늘의 게임 ─────────────────────────────────────

function refreshGames() {
  revalidatePath("/t/game");
  revalidatePath("/s", "layout");
}

export async function saveGameAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const gameId = text(form, "gameId") || null;
  const result = await saveGame(db, teacher.classId, gameId, { title: text(form, "title"), url: text(form, "url"), description: text(form, "description") });
  if (!result.ok) return { ok: false, message: result.message };
  refreshGames();
  return { ok: true, message: gameId ? "게임을 고쳤어요." : "게임을 올렸어요." };
}

export async function toggleGameAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher } = await requireTeacher();
  const active = text(form, "active") === "1";
  const result = await setGameActive(db, teacher.classId, text(form, "gameId"), active);
  if (!result.ok) return { ok: false, message: result.message };
  refreshGames();
  return { ok: true, message: active ? "다시 뽑기에 넣었어요." : "이 게임은 쉬어요." };
}

export async function chooseGameAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const result = await chooseTodayGame(db, teacher.classId, text(form, "gameId"), today);
  if (!result.ok) return { ok: false, message: result.message };
  refreshGames();
  return { ok: true, message: "오늘의 게임으로 정했어요." };
}
