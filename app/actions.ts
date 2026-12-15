"use server";
// 서버 액션. 모든 액션은 쿠키 세션으로 사용자를 다시 확인한다. 화면이 보낸 ID를 믿지 않는다.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/server/db/client.ts";
import { changeStudentPin, endSession, loginStudent, loginTeacher } from "@/lib/server/services/auth.ts";
import { chooseJob, finishOnboarding, saveMoney, submitTask, withdrawMoney } from "@/lib/server/services/student.ts";
import { markUnlocksSeen } from "@/lib/server/services/progress.ts";
import {
  bulkCreateStudents, changeStudentJob, resetStudentPin, resolveFlag, reviewSubmission, setClassName, setFeature,
  setStageOverride, setStartDate, setStudentStatus, settle, type IssuedPin,
} from "@/lib/server/services/teacher.ts";
import { clearSessionCookie, requireStudent, requireTeacher, sessionToken, setSessionCookie } from "@/lib/server/session.ts";
import { parseRoster } from "@/lib/roster.ts";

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

export async function finishOnboardingAction(): Promise<void> {
  const { db, student } = await requireStudent("welcome");
  await finishOnboarding(db, student.id);
  redirect("/s");
}

export async function submitTaskAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const result = await submitTask(db, student.id, { taskKey: text(form, "taskKey"), summary: text(form, "summary"), evidenceUrl: text(form, "evidenceUrl") }, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: "기록했어요! 선생님이 확인하면 완료돼요." };
}

export async function bankAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, student, today } = await requireStudent("app");
  const amount = Number(text(form, "amount"));
  const result = text(form, "kind") === "withdraw" ? await withdrawMoney(db, student.id, amount) : await saveMoney(db, student.id, amount, today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/s", "layout");
  return { ok: true, message: text(form, "kind") === "withdraw" ? `${amount.toLocaleString()}꿈을 찾았어요.` : `${amount.toLocaleString()}꿈을 저축했어요.` };
}

export async function markUnlocksSeenAction(): Promise<void> {
  const { db, student } = await requireStudent("app");
  await markUnlocksSeen(db, student.id);
  revalidatePath("/s", "layout");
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
  const { db, teacher } = await requireTeacher();
  const studentId = text(form, "studentId");
  const op = text(form, "op");
  let result: { ok: boolean; message?: string };
  if (op === "status") result = await setStudentStatus(db, teacher.classId, studentId, text(form, "value") === "disabled" ? "disabled" : "active");
  else if (op === "feature") result = await setFeature(db, teacher.classId, studentId, text(form, "feature"), text(form, "value") === "open");
  else if (op === "stage") result = await setStageOverride(db, teacher.classId, studentId, text(form, "value") ? Number(text(form, "value")) : null);
  else if (op === "job") result = await changeStudentJob(db, teacher.classId, studentId, text(form, "value") || null);
  else result = { ok: false, message: "지원하지 않는 요청이에요." };
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: "반영했어요." };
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

export async function settleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const { db, teacher, today } = await requireTeacher();
  const result = await settle(db, teacher, Number(text(form, "week")), today);
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/t", "layout");
  return { ok: true, message: `정산했어요. 주급 ${result.paid}명${result.flagged ? `, 확인할 일 ${result.flagged}건` : ""}.` };
}

export async function resolveFlagAction(form: FormData): Promise<void> {
  const { db, teacher } = await requireTeacher();
  await resolveFlag(db, teacher.classId, text(form, "flagId"));
  revalidatePath("/t", "layout");
}
