// 직업 세계·직업·기본업무 기본 목록. ensureCatalog가 매번 같은 내용으로 맞춘다(덮어쓰기).
import { notInArray, sql } from "drizzle-orm";
import { ECONOMY } from "../../odyssey/config.ts";
import { JOB_WORLDS } from "../../odyssey/config.ts";
import { TASKS } from "../../odyssey/tasks.ts";
import type { Db } from "./client.ts";
import { basicJobTasks, jobWorlds, jobs } from "./schema.ts";

/** active: false면 학생이 새로 고를 수 없다(지난 기록은 남는다) */
type JobSeed = { code: string; worldKey: string; title: string; description: string; icon: string; competencies: Record<string, number>; active?: boolean };
export const JOBS: JobSeed[] = [
  { code: "banker", worldKey: "info", title: "은행원", icon: "🏦", description: "친구들의 저축과 출금을 확인하고 건강한 금융생활을 돕습니다.", competencies: { knowledge_information: 2, self_management: 1 } },
  { code: "teacher", worldKey: "help", title: "교사", icon: "📘", description: "친구의 배움을 돕고 학습자료를 정리합니다.", competencies: { collaborative_communication: 2, knowledge_information: 1 } },
  { code: "counselor", worldKey: "help", title: "상담사", icon: "💬", description: "친구의 마음을 살피고, 혼자인 친구가 없게 먼저 다가갑니다.", competencies: { collaborative_communication: 2, community: 1 } },
  { code: "maker", worldKey: "make", title: "목공·제작자", icon: "🛠️", description: "교실과 행사에 필요한 물품을 직접 만듭니다.", competencies: { creative_thinking: 2, self_management: 1 } },
  { code: "engineer", worldKey: "make", title: "엔지니어", icon: "⚙️", description: "교실 기기가 잘 돌아가게 살피고, 친구에게 쓰는 방법을 알려 줍니다.", competencies: { creative_thinking: 2, knowledge_information: 1 } },
  { code: "reporter", worldKey: "express", title: "기자", icon: "📰", description: "학급 소식을 취재하고 알기 쉽게 전합니다.", competencies: { collaborative_communication: 2, knowledge_information: 1 } },
  { code: "designer", worldKey: "express", title: "디자이너", icon: "🎨", description: "안내물과 게시물을 보기 좋게 표현합니다.", competencies: { aesthetic_emotion: 2, creative_thinking: 1 } },
  { code: "analyst", worldKey: "info", title: "데이터분석가", icon: "📊", description: "우리 반의 숫자를 모아 그래프로 보여 주고 의미를 찾습니다.", competencies: { knowledge_information: 2, creative_thinking: 1 } },
  { code: "planner", worldKey: "organize", title: "행사기획자", icon: "🗓️", description: "행사의 역할·준비물·일정을 계획합니다.", competencies: { community: 2, collaborative_communication: 1 }, active: false },
  { code: "police", worldKey: "organize", title: "경찰관", icon: "👮", description: "우리 반이 안전하게 지내도록 위험을 미리 막고, 규칙을 알리고, 어려운 일은 선생님께 연결합니다.", competencies: { community: 2, collaborative_communication: 1 } },
  { code: "hr", worldKey: "organize", title: "인사담당자", icon: "🗂️", description: "사람과 일을 이어 줍니다. 공고를 알리고, 일손이 필요한 친구를 돕습니다.", competencies: { community: 2, self_management: 1 } },
  { code: "environment", worldKey: "space", title: "환경관리사", icon: "🌿", description: "우리 반 1인1역 비서예요. 친구들이 맡은 역할을 했는지 매일 확인하고, 쓰레기 줍기와 자리 정돈으로 교실을 깔끔하게 지킵니다.", competencies: { community: 2, self_management: 1 } },
  { code: "facility", worldKey: "space", title: "시설관리자", icon: "🔧", description: "교실과 학교에서 고장 난 곳을 찾고, 함께 쓰는 곳을 지킵니다.", competencies: { self_management: 2, community: 1 } },
  { code: "librarian", worldKey: "info", title: "사서", icon: "📚", description: "아침 독서를 열고, 책과 친구를 이어 줍니다.", competencies: { knowledge_information: 2, aesthetic_emotion: 1 } },
];

export const PROOF_MODE_LABEL: Record<string, string> = {
  act: "한 일", photo: "결과물 사진 또는 링크", result: "만든 결과물 설명", peer: "도움받은 친구 이름", checklist: "점검한 내용", system: "기록 확인",
};

export async function ensureCatalog(db: Db): Promise<void> {
  await db.insert(jobWorlds).values([...JOB_WORLDS]).onConflictDoUpdate({
    target: jobWorlds.key, set: { name: sql`excluded.name`, description: sql`excluded.description`, sortOrder: sql`excluded.sort_order` },
  });
  await db.insert(jobs).values(JOBS.map((job) => ({ ...job, active: job.active ?? true, salary: ECONOMY.weeklySalary }))).onConflictDoUpdate({
    target: jobs.code,
    set: { worldKey: sql`excluded.world_key`, title: sql`excluded.title`, description: sql`excluded.description`, icon: sql`excluded.icon`, competencies: sql`excluded.competencies`, salary: sql`excluded.salary`, active: sql`excluded.active` },
  });
  await db.insert(basicJobTasks).values(TASKS.map(({ reserve, required, weekday, pair, ...task }, index) => ({
    ...task, status: reserve ? "reserve" : "use", required: required ?? false, weekday: weekday ?? null, pair: pair ?? false, sortOrder: index,
  }))).onConflictDoUpdate({
    target: basicJobTasks.key,
    set: {
      jobCode: sql`excluded.job_code`, title: sql`excluded.title`, description: sql`excluded.description`, proofMode: sql`excluded.proof_mode`, sortOrder: sql`excluded.sort_order`,
      icon: sql`excluded.icon`, status: sql`excluded.status`, required: sql`excluded.required`, weekday: sql`excluded.weekday`, pair: sql`excluded.pair`,
    },
  });
  // 목록에서 빠진 옛 업무는 지난 기록 때문에 지우지 않고 숨긴다
  await db.update(basicJobTasks).set({ status: "retired" }).where(notInArray(basicJobTasks.key, TASKS.map((t) => t.key)));
}
