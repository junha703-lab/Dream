// 직업 세계·직업·기본업무 기본 목록. ensureCatalog가 매번 같은 내용으로 맞춘다(덮어쓰기).
import { sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import { basicJobTasks, jobWorlds, jobs } from "./schema.ts";

export const JOB_WORLDS = [
  { key: "help", name: "사람을 돕는 일", description: "배움과 마음을 살피며 서로의 성장을 돕는 세계", sortOrder: 1 },
  { key: "make", name: "만들고 해결하는 일", description: "아이디어를 만들고 불편을 해결하는 세계", sortOrder: 2 },
  { key: "info", name: "정보와 돈을 다루는 일", description: "정보와 경제 흐름을 정확히 다루는 세계", sortOrder: 3 },
  { key: "express", name: "알리고 표현하는 일", description: "생각과 소식을 매력적으로 전하는 세계", sortOrder: 4 },
  { key: "organize", name: "조직하고 운영하는 일", description: "사람과 일정을 연결해 함께 움직이는 세계", sortOrder: 5 },
  { key: "space", name: "환경과 공간을 관리하는 일", description: "모두가 지내는 공간을 안전하고 쾌적하게 만드는 세계", sortOrder: 6 },
];

type JobSeed = { code: string; worldKey: string; title: string; description: string; icon: string; competencies: Record<string, number> };
export const JOBS: JobSeed[] = [
  { code: "banker", worldKey: "info", title: "은행원", icon: "🏦", description: "친구들의 저축과 출금을 확인하고 건강한 금융생활을 돕습니다.", competencies: { knowledge_information: 2, self_management: 1 } },
  { code: "teacher", worldKey: "help", title: "교사", icon: "📘", description: "친구의 배움을 돕고 학습자료를 정리합니다.", competencies: { collaborative_communication: 2, knowledge_information: 1 } },
  { code: "counselor", worldKey: "help", title: "상담사", icon: "💬", description: "학급 의견을 경청하고 더 나은 생활 아이디어를 모읍니다.", competencies: { collaborative_communication: 2, community: 1 } },
  { code: "maker", worldKey: "make", title: "목공·제작자", icon: "🛠️", description: "교실과 행사에 필요한 물품을 직접 만듭니다.", competencies: { creative_thinking: 2, self_management: 1 } },
  { code: "engineer", worldKey: "make", title: "엔지니어", icon: "⚙️", description: "교실의 불편을 발견하고 해결안을 시험합니다.", competencies: { creative_thinking: 2, knowledge_information: 1 } },
  { code: "reporter", worldKey: "express", title: "기자", icon: "📰", description: "학급 소식을 취재하고 알기 쉽게 전합니다.", competencies: { collaborative_communication: 2, knowledge_information: 1 } },
  { code: "designer", worldKey: "express", title: "디자이너", icon: "🎨", description: "안내물과 게시물을 보기 좋게 표현합니다.", competencies: { aesthetic_emotion: 2, creative_thinking: 1 } },
  { code: "analyst", worldKey: "info", title: "데이터분석가", icon: "📊", description: "설문과 투표 결과를 정리해 의미를 찾습니다.", competencies: { knowledge_information: 2, creative_thinking: 1 } },
  { code: "planner", worldKey: "organize", title: "행사기획자", icon: "🗓️", description: "행사의 역할·준비물·일정을 계획합니다.", competencies: { community: 2, collaborative_communication: 1 } },
  { code: "hr", worldKey: "organize", title: "인사담당자", icon: "🗂️", description: "공고와 참여 기록을 정리해 일이 잘 이어지게 돕습니다.", competencies: { community: 2, self_management: 1 } },
  { code: "environment", worldKey: "space", title: "환경관리사", icon: "🌿", description: "교실 환경을 살피고 개선 아이디어를 실천합니다.", competencies: { community: 2, self_management: 1 } },
  { code: "facility", worldKey: "space", title: "시설관리자", icon: "🔧", description: "교실 물품을 점검하고 수리할 일을 연결합니다.", competencies: { self_management: 2, community: 1 } },
  { code: "librarian", worldKey: "info", title: "사서", icon: "📚", description: "학급문고를 정리하고 친구에게 읽을 책을 추천합니다.", competencies: { knowledge_information: 2, aesthetic_emotion: 1 } },
];

type TaskSeed = { key: string; jobCode: string; title: string; description: string; proofMode: string };
export const BASIC_TASKS: TaskSeed[] = [
  { key: "bank_review", jobCode: "banker", title: "은행 장부 확인", description: "오늘 친구들의 저축·출금 기록을 살펴보고 이상한 점이 없는지 확인해요.", proofMode: "checklist" },
  { key: "bank_guide", jobCode: "banker", title: "저축 안내하기", description: "저축을 처음 하는 친구에게 은행 이용 방법을 알려 줘요.", proofMode: "peer" },
  { key: "teacher_learning_help", jobCode: "teacher", title: "친구 학습 돕기", description: "친구에게 학습 내용을 설명하고 이해에 도움이 되었는지 확인해요.", proofMode: "peer" },
  { key: "teacher_quiz", jobCode: "teacher", title: "복습 퀴즈 만들기", description: "배운 내용을 떠올릴 수 있는 짧은 복습 퀴즈를 만들어요.", proofMode: "result" },
  { key: "counselor_listen", jobCode: "counselor", title: "학급 의견 듣기", description: "친구의 학급생활 의견을 존중하며 듣고 핵심을 기록해요.", proofMode: "peer" },
  { key: "counselor_survey", jobCode: "counselor", title: "학급 만족도 정리", description: "학급생활 만족도나 건의사항을 모아 정리해요.", proofMode: "result" },
  { key: "maker_object", jobCode: "maker", title: "교실 물품 만들기", description: "교실이나 행사에 필요한 간단한 물품 또는 소품을 만들어요.", proofMode: "photo" },
  { key: "maker_storage", jobCode: "maker", title: "수납 방법 개선", description: "교실 물품을 더 편리하게 정리할 방법을 만들고 적용해요.", proofMode: "photo" },
  { key: "engineer_test", jobCode: "engineer", title: "해결안 시험하기", description: "교실의 불편을 해결할 아이디어를 실제로 시험하고 결과를 기록해요.", proofMode: "photo" },
  { key: "engineer_design", jobCode: "engineer", title: "해결 구조 설계하기", description: "물품이나 공간을 개선할 아이디어를 그림이나 글로 설계해요.", proofMode: "result" },
  { key: "reporter_news", jobCode: "reporter", title: "학급 뉴스 작성", description: "학급의 소식을 사실에 맞게 취재하고 알기 쉽게 정리해요.", proofMode: "result" },
  { key: "reporter_interview", jobCode: "reporter", title: "친구 인터뷰", description: "친구의 동의를 받고 질문하고 답변의 핵심을 기록해요.", proofMode: "peer" },
  { key: "designer_poster", jobCode: "designer", title: "포스터·안내물 만들기", description: "행사나 학급 소식을 한눈에 알아볼 수 있는 시각 자료로 만들어요.", proofMode: "photo" },
  { key: "designer_material", jobCode: "designer", title: "발표·게시 자료 디자인", description: "목적에 맞게 발표자료, 이름표 또는 게시물을 디자인해요.", proofMode: "result" },
  { key: "analyst_data", jobCode: "analyst", title: "설문·투표 결과 분석", description: "설문이나 투표 결과를 표·그래프로 정리하고 의미를 찾아요.", proofMode: "result" },
  { key: "analyst_problem", jobCode: "analyst", title: "데이터로 문제 살피기", description: "학급 문제와 관련된 자료를 모아 근거가 보이게 정리해요.", proofMode: "result" },
  { key: "planner_plan", jobCode: "planner", title: "행사 계획 세우기", description: "행사의 목적, 순서, 준비물과 일정을 계획서로 정리해요.", proofMode: "result" },
  { key: "planner_roles", jobCode: "planner", title: "행사 역할 나누기", description: "친구들의 의견을 듣고 행사 역할을 공정하게 나누어요.", proofMode: "peer" },
  { key: "hr_posting", jobCode: "hr", title: "참여 기록 확인", description: "오늘의 업무 참여 기록을 확인하고 빠진 내용을 정리해요.", proofMode: "checklist" },
  { key: "hr_assignment", jobCode: "hr", title: "업무 배정 돕기", description: "친구들의 의견을 듣고 공정한 업무 배정안을 만들어요.", proofMode: "peer" },
  { key: "environment_check", jobCode: "environment", title: "교실 환경 점검", description: "정리, 분리배출, 환기 등 교실 환경을 체크리스트로 살펴요.", proofMode: "checklist" },
  { key: "environment_improve", jobCode: "environment", title: "환경 개선 실천", description: "교실 환경의 전후 모습이 보이도록 한 가지 개선을 실천해요.", proofMode: "photo" },
  { key: "facility_check", jobCode: "facility", title: "교실 물품 안전 점검", description: "책상·의자·교실 물품 상태를 확인하고 점검 결과를 기록해요.", proofMode: "checklist" },
  { key: "facility_report", jobCode: "facility", title: "고장·불편 신고", description: "고장이나 불편을 발견해 제작자 또는 엔지니어에게 알려요.", proofMode: "photo" },
  { key: "librarian_library_management", jobCode: "librarian", title: "학급문고 관리", description: "책이 제자리에 있는지 살펴보고 빌리거나 돌려준 책을 정리해요.", proofMode: "checklist" },
  { key: "librarian_book_recommendation", jobCode: "librarian", title: "책 추천", description: "친구가 읽을 만한 책을 고르고 추천하는 까닭을 짧게 소개해요.", proofMode: "result" },
];

export const PROOF_MODE_LABEL: Record<string, string> = {
  photo: "결과물 사진 또는 링크", result: "만든 결과물 설명", peer: "도움받은 친구 이름", checklist: "점검한 내용", system: "기록 확인",
};

export async function ensureCatalog(db: Db): Promise<void> {
  await db.insert(jobWorlds).values(JOB_WORLDS).onConflictDoUpdate({
    target: jobWorlds.key, set: { name: sql`excluded.name`, description: sql`excluded.description`, sortOrder: sql`excluded.sort_order` },
  });
  await db.insert(jobs).values(JOBS).onConflictDoUpdate({
    target: jobs.code,
    set: { worldKey: sql`excluded.world_key`, title: sql`excluded.title`, description: sql`excluded.description`, icon: sql`excluded.icon`, competencies: sql`excluded.competencies` },
  });
  await db.insert(basicJobTasks).values(BASIC_TASKS.map((task, index) => ({ ...task, sortOrder: index }))).onConflictDoUpdate({
    target: basicJobTasks.key,
    set: { jobCode: sql`excluded.job_code`, title: sql`excluded.title`, description: sql`excluded.description`, proofMode: sql`excluded.proof_mode`, sortOrder: sql`excluded.sort_order` },
  });
}
