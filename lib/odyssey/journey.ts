// 5단계 규칙: 이번 주 생각, 직업별 주급, 교사 리포트의 살펴볼 점. 순수 함수라 DB 없이 테스트한다.
import type { Check } from "./life.ts";
import type { VoyagePhase } from "./calendar.ts";

/** 주차별 "이번 주 생각" 질문(1주차부터) */
export const WEEKLY_QUESTIONS = [
  "시간이 빨리 간 일은 무엇이었나요?",
  "이번 주에 내가 한 일 중 누군가에게 도움이 된 일은 무엇인가요?",
  "새로 해 보니 생각과 달랐던 일은 무엇인가요?",
  "나는 어떤 힘을 자주 쓰는 사람인 것 같나요?",
  "친구들과 함께해서 더 잘된 일은 무엇인가요?",
  "내가 번 꿈을 어디에 쓰고 모았나요? 잘 쓴 것 같나요?",
  "이번 항해를 한 문장으로 말한다면?",
] as const;

export const REFLECTION = { min: 5, max: 200 } as const;

export function weeklyQuestion(week: number): string {
  return WEEKLY_QUESTIONS[Math.min(WEEKLY_QUESTIONS.length, Math.max(1, week)) - 1];
}

export function checkReflection(body: string, phase: VoyagePhase): Check {
  if (phase === "before") return { ok: false, message: "아직 출항 전이에요. 항해가 시작되면 쓸 수 있어요." };
  if (phase === "finished") return { ok: false, message: "항해가 끝나서 더 쓸 수 없어요." };
  const n = body.trim().length;
  if (n < REFLECTION.min || n > REFLECTION.max) return { ok: false, message: `생각을 ${REFLECTION.min}~${REFLECTION.max}글자로 적어 주세요.` };
  return { ok: true };
}

/** 직업별 주급. 직업 사이의 차이가 너무 벌어지지 않게 범위를 둔다 */
export const SALARY = { min: 500, max: 2000, unit: 100 } as const;

export function checkSalary(amount: number): Check {
  if (!Number.isInteger(amount) || amount < SALARY.min || amount > SALARY.max || amount % SALARY.unit) {
    return { ok: false, message: `주급은 ${SALARY.min}~${SALARY.max.toLocaleString("ko-KR")}꿈, ${SALARY.unit}꿈 단위로 정해 주세요.` };
  }
  return { ok: true };
}

export type CareInput = {
  phase: VoyagePhase;
  day: number;
  firstLogin: boolean;
  hasJob: boolean;
  /** 이번 주에 낸 기본업무(확인 완료 + 확인 대기) */
  tasksThisWeek: number;
  postings: number;
  saved: boolean;
};

/** 교사가 먼저 살펴볼 점. 점수나 순위가 아니라 "아직 못 해 본 경험"만 알려 준다 */
export function careSignals(s: CareInput): string[] {
  if (s.firstLogin) return ["첫 로그인 전"];
  if (!s.hasJob) return ["직업 고르기 전"];
  if (s.phase !== "sailing") return [];
  const out: string[] = [];
  const dayOfWeek = ((s.day - 1) % 7) + 1;
  if (dayOfWeek >= 3 && s.tasksThisWeek === 0) out.push("이번 주 업무 없음");
  if (s.day >= 10 && !s.saved) out.push("저축 경험 전");
  if (s.day >= 15 && s.postings === 0) out.push("공고 경험 전");
  return out;
}
