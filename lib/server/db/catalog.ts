// 직업 세계·직업·기본업무 기본 목록. ensureCatalog가 매번 같은 내용으로 맞춘다(덮어쓰기).
import { sql } from "drizzle-orm";
import { ECONOMY } from "../../odyssey/config.ts";
import { JOB_WORLDS } from "../../odyssey/config.ts";
import type { Db } from "./client.ts";
import { basicJobTasks, jobWorlds, jobs } from "./schema.ts";

/** active: false면 학생이 새로 고를 수 없다(지난 기록은 남는다) */
type JobSeed = { code: string; worldKey: string; title: string; description: string; icon: string; competencies: Record<string, number>; active?: boolean };
export const JOBS: JobSeed[] = [
  { code: "banker", worldKey: "info", title: "은행원", icon: "🏦", description: "친구들의 저축과 출금을 확인하고 건강한 금융생활을 돕습니다.", competencies: { knowledge_information: 2, self_management: 1 } },
  { code: "teacher", worldKey: "help", title: "교사", icon: "📘", description: "친구의 배움을 돕고 학습자료를 정리합니다.", competencies: { collaborative_communication: 2, knowledge_information: 1 } },
  { code: "counselor", worldKey: "help", title: "상담사", icon: "💬", description: "학급 의견을 경청하고 더 나은 생활 아이디어를 모읍니다.", competencies: { collaborative_communication: 2, community: 1 } },
  { code: "maker", worldKey: "make", title: "목공·제작자", icon: "🛠️", description: "교실과 행사에 필요한 물품을 직접 만듭니다.", competencies: { creative_thinking: 2, self_management: 1 } },
  { code: "engineer", worldKey: "make", title: "엔지니어", icon: "⚙️", description: "교실의 불편을 발견하고 해결안을 시험합니다.", competencies: { creative_thinking: 2, knowledge_information: 1 } },
  { code: "reporter", worldKey: "express", title: "기자", icon: "📰", description: "학급 소식을 취재하고 알기 쉽게 전합니다.", competencies: { collaborative_communication: 2, knowledge_information: 1 } },
  { code: "designer", worldKey: "express", title: "디자이너", icon: "🎨", description: "안내물과 게시물을 보기 좋게 표현합니다.", competencies: { aesthetic_emotion: 2, creative_thinking: 1 } },
  { code: "analyst", worldKey: "info", title: "데이터분석가", icon: "📊", description: "우리 반의 숫자를 모아 그래프로 보여 주고 의미를 찾습니다.", competencies: { knowledge_information: 2, creative_thinking: 1 } },
  { code: "planner", worldKey: "organize", title: "행사기획자", icon: "🗓️", description: "행사의 역할·준비물·일정을 계획합니다.", competencies: { community: 2, collaborative_communication: 1 }, active: false },
  { code: "police", worldKey: "organize", title: "경찰관", icon: "👮", description: "우리 반이 안전하게 지내도록 위험을 미리 막고, 규칙을 알리고, 어려운 일은 선생님께 연결합니다.", competencies: { community: 2, collaborative_communication: 1 } },
  { code: "hr", worldKey: "organize", title: "인사담당자", icon: "🗂️", description: "공고와 참여 기록을 정리해 일이 잘 이어지게 돕습니다.", competencies: { community: 2, self_management: 1 } },
  { code: "environment", worldKey: "space", title: "환경관리사", icon: "🌿", description: "우리 반 1인1역 비서예요. 친구들이 맡은 역할을 했는지 매일 확인하고, 쓰레기 줍기와 자리 정돈으로 교실을 깔끔하게 지킵니다.", competencies: { community: 2, self_management: 1 } },
  { code: "facility", worldKey: "space", title: "시설관리자", icon: "🔧", description: "교실 물품을 점검하고 수리할 일을 연결합니다.", competencies: { self_management: 2, community: 1 } },
  { code: "librarian", worldKey: "info", title: "사서", icon: "📚", description: "학급문고를 정리하고 친구에게 읽을 책을 추천합니다.", competencies: { knowledge_information: 2, aesthetic_emotion: 1 } },
];

type TaskSeed = { key: string; jobCode: string; title: string; description: string; proofMode: string };
export const BASIC_TASKS: TaskSeed[] = [
  {key: "bank_review",jobCode: "banker",title: "은행 창구 장부 확인",description: "쉬는 시간에 은행원 창구를 열고 오늘 들어온 저축·출금 기록이 맞는지 하나씩 확인해요. (첫 주급이 나오는 2주차부터)",proofMode: "checklist"},
  {key: "bank_interest",jobCode: "banker",title: "이자 주는 날 준비",description: "주급날 전에 은행원 창구에서 이번 주 이자 합계를 확인하고, 저축 500·1,000·2,000꿈이면 이자가 얼마인지 직접 계산해 칠판에 알려요. 이자는 주급날 앱이 넣어 줘요. 친구가 얼마를 저축했는지는 묻거나 적지 않아요.",proofMode: "checklist"},
  {key: "bank_guide",jobCode: "banker",title: "저축 상담하기",description: "저축을 처음 하는 친구에게 이자가 언제, 얼마나 붙는지 예를 들어 설명해 줘요.",proofMode: "peer"},
  {key: "bank_board",jobCode: "banker",title: "금융 알림판 쓰기",description: "칠판 한쪽에 이번 주 주급날 정산·이자율·저축 팁을 적어 반 친구들에게 알려요.",proofMode: "photo"},
  {key: "bank_count",jobCode: "banker",title: "주급·세금 계산 돕기",description: "친구가 이번 주에 받을 주급과 낼 주거비(세금)를 함께 계산해 보고, 남는 꿈으로 무엇을 할지 이야기해요.",proofMode: "peer"},
  {key: "teacher_learning_help",jobCode: "teacher",title: "친구 가르쳐 주기",description: "수업에서 배운 내용을 어려워하는 친구에게 풀이 순서대로 가르쳐 줘요(답만 알려 주지 않기). 배운 친구가 확인해 줘요.",proofMode: "peer"},
  {key: "teacher_quiz",jobCode: "teacher",title: "아침 복습 퀴즈",description: "어제 배운 내용으로 3문제 퀴즈를 만들어 아침 시간에 내고 함께 답을 맞혀요.",proofMode: "result"},
  {key: "teacher_homework",jobCode: "teacher",title: "과제 모으기",description: "아침에 알림장·과제를 모아 번호 순서로 정리하고 선생님께 전달해요. 아직 못 낸 친구는 선생님께만 알려요.",proofMode: "checklist"},
  {key: "teacher_morning",jobCode: "teacher",title: "아침 활동 진행",description: "받아쓰기·일기 쓰기·아침 문제 풀이 같은 아침 활동 시작을 알리고 차분하게 진행해요. (아침 독서는 사서가 맡아요)",proofMode: "result"},
  {key: "counselor_listen",jobCode: "counselor",title: "친구 한 명 상담하기",description: "쉬는 시간에 고민이 있는 친구 한 명의 이야기를 끝까지 듣고 함께 방법을 찾아요. 들은 내용은 비밀로 지키고, 기록에는 친구 이름과 고민 없이 내가 어떻게 들었는지만 적어요.",proofMode: "result"},
  {key: "counselor_survey",jobCode: "counselor",title: "건의함 정리·학급회의 준비",description: "건의함 쪽지를 비슷한 의견끼리 묶어 학급회의 안건 3가지로 정리하고, 회의 순서를 칠판에 적어요. (건의함이 없으면 먼저 만들어요)",proofMode: "result"},
  {key: "counselor_mood",jobCode: "counselor",title: "아침 안부 묻기",description: "아침에 기운 없어 보이거나 혼자 있는 친구에게 먼저 인사하고 안부를 물어요. (이름 없이 느낀 점만 적기)",proofMode: "result"},
  {key: "counselor_praise",jobCode: "counselor",title: "칭찬 쪽지 전하기",description: "오늘 친구를 도와준 사람을 찾아 칭찬 쪽지를 써서 직접 전해 줘요.",proofMode: "peer"},
  {key: "maker_object",jobCode: "maker",title: "교실 물품 만들기",description: "모둠 번호판, 이름표, 행사 소품처럼 교실에 필요한 물건을 종이·상자로 만들어요.",proofMode: "photo"},
  {key: "maker_storage",jobCode: "maker",title: "학용품 정리함 만들기",description: "가위·풀·색연필 바구니나 사물함 칸 이름표를 만들어 찾기 쉽게 정리해요.",proofMode: "photo"},
  {key: "maker_repair",jobCode: "maker",title: "이름표·게시물 보수",description: "하루 한 번 교실을 둘러보고 떨어지거나 찢어진 이름표·게시물을 테이프·풀로 고쳐요.",proofMode: "checklist"},
  {key: "maker_prepare",jobCode: "maker",title: "만들기 준비물 나누기",description: "미술·실과 시간 전에 준비물을 모둠별로 나눠 놓고, 끝나면 남은 재료를 정리해요.",proofMode: "checklist"},
  {key: "engineer_test",jobCode: "engineer",title: "교실 불편 해결해 보기",description: "줄이 엉킨 블라인드, 자꾸 넘어지는 물건처럼 교실의 불편 하나를 골라 해결 방법을 시험해요.",proofMode: "photo"},
  {key: "engineer_design",jobCode: "engineer",title: "개선 설계도 그리기",description: "교실 물건이나 자리 배치를 더 편하게 바꿀 방법을 그림과 설명으로 설계해요.",proofMode: "result"},
  {key: "engineer_device",jobCode: "engineer",title: "교실 기기 담당",description: "수업 전에 TV·전자칠판·컴퓨터가 잘 켜지는지 확인하고, 마칠 때 꺼졌는지 살펴요.",proofMode: "checklist"},
  {key: "engineer_lab",jobCode: "engineer",title: "태블릿 충전 점검",description: "태블릿 보관함을 열어 충전이 잘 되는지 확인하고, 엉킨 충전 줄을 정리해 빠진 자리를 알려요.",proofMode: "checklist"},
  {key: "reporter_news",jobCode: "reporter",title: "학급 뉴스 쓰기",description: "이번 주 우리 반에서 있었던 일을 육하원칙(누가·언제·어디서·무엇을·어떻게·왜)으로 짧게 기사로 써요.",proofMode: "result"},
  {key: "reporter_interview",jobCode: "reporter",title: "친구 인터뷰",description: "친구에게 먼저 허락을 받고 3가지 질문을 한 뒤, 답의 핵심을 정리해요.",proofMode: "peer"},
  {key: "reporter_notice",jobCode: "reporter",title: "알림장 전달하기",description: "알림장 내용과 준비물을 칠판 알림 칸에 옮겨 적고, 결석한 친구에게 전해 줄 쪽지를 만들어요.",proofMode: "checklist"},
  {key: "reporter_photo",jobCode: "reporter",title: "활동 사진 기록",description: "선생님 허락을 받고 수업·행사 장면을 사진이나 그림으로 남기고 한 줄 설명을 붙여요.",proofMode: "photo"},
  {key: "designer_poster",jobCode: "designer",title: "포스터·안내문 만들기",description: "행사나 학급 규칙을 한눈에 알아볼 수 있게 글자 크기·색·그림을 정해 포스터로 만들어요.",proofMode: "photo"},
  {key: "designer_material",jobCode: "designer",title: "오늘의 칠판 꾸미기",description: "아침에 칠판 한쪽에 날짜·요일과 오늘의 한마디를 보기 좋게 적어요.",proofMode: "photo"},
  {key: "designer_board",jobCode: "designer",title: "교실 게시판 꾸미기",description: "계절·행사에 맞게 교실 게시판의 제목, 테두리, 배치를 새로 꾸며요.",proofMode: "photo"},
  {key: "designer_schedule",jobCode: "designer",title: "이번 주 시간표 만들기",description: "이번 주 시간표·행사 날짜를 보기 쉽게 그려 교실 앞에 붙여요.",proofMode: "photo"},
  {key: "analyst_data",jobCode: "analyst",title: "설문·투표 결과 정리",description: "학급 투표나 설문 결과를 세어 표나 막대그래프로 정리하고 알게 된 점을 한 줄로 써요.",proofMode: "result"},
  {key: "analyst_problem",jobCode: "analyst",title: "오늘의 미세먼지·날씨",description: "아침에 미세먼지와 날씨를 확인해 칠판에 적고, 오늘 바깥 놀이를 해도 되는지 알려요.",proofMode: "checklist"},
  {key: "analyst_lunch",jobCode: "analyst",title: "1인1역 완료율 그래프",description: "환경관리사의 1인1역 검사표를 보고 요일별로 몇 명이 역할을 끝냈는지 막대그래프로 그려요. (친구 이름 없이 반 전체 숫자만)",proofMode: "result"},
  {key: "analyst_reading",jobCode: "analyst",title: "독서 기록 세기",description: "학급 독서 기록장을 보고 이번 주 우리 반이 읽은 책 수를 세어 그래프로 나타내요.",proofMode: "result"},
  {key: "planner_plan",jobCode: "planner",title: "행사 계획 세우기",description: "학급 행사(생일 축하·체육 놀이 등)의 목적, 순서, 준비물, 날짜를 계획서로 정리해요.",proofMode: "result"},
  {key: "planner_roles",jobCode: "planner",title: "놀이 시간 운영",description: "쉬는 시간이나 점심시간에 친구들과 함께할 놀이를 정하고, 규칙을 안내해서 같이 해요.",proofMode: "result"},
  {key: "planner_meeting",jobCode: "planner",title: "학급회의 준비",description: "학급회의 안건과 순서를 칠판에 적고, 회의 시간을 재며 진행을 도와요.",proofMode: "result"},
  {key: "planner_birthday",jobCode: "planner",title: "이달의 생일 축하",description: "이번 달 생일인 친구를 확인하고 축하 노래·편지 같은 축하 순서를 준비해요.",proofMode: "photo"},
  {key: "hr_posting",jobCode: "hr",title: "1인1역 어려운 점 듣기",description: "친구들에게 1인1역을 하며 힘든 점이나 바꾸고 싶은 점을 듣고, 다음 역할 바꿀 때 참고할 수 있게 정리해요.",proofMode: "peer"},
  {key: "hr_assignment",jobCode: "hr",title: "역할 배정 돕기",description: "새로 역할을 바꿀 때 친구들의 희망을 듣고 공평한 배정안을 만들어요.",proofMode: "peer"},
  {key: "hr_absent",jobCode: "hr",title: "결석한 친구 챙기기",description: "결석한 친구 책상에 오늘 받은 안내장·학습지를 모아 두고, 다음 날 무엇을 배웠는지 알려 줘요.",proofMode: "checklist"},
  {key: "hr_newrole",jobCode: "hr",title: "새 역할 안내하기",description: "역할이 바뀐 친구에게 해야 할 일과 시간을 차근차근 설명해 줘요.",proofMode: "peer"},
  {key: "police_safety",jobCode: "police",title: "복도·교실 안전 지킴",description: "쉬는 시간에 복도와 교실을 살피고, 뛰는 친구에게 '걸어가자'라고 부드럽게 말해 줘요.",proofMode: "checklist"},
  {key: "police_rule",jobCode: "police",title: "이번 주 안전 규칙 알리기",description: "이번 주에 지킬 안전 규칙 하나를 정해 칠판에 적고, 아침에 친구들에게 알려요.",proofMode: "photo"},
  {key: "police_stop",jobCode: "police",title: "위험한 장난 말리기",description: "위험한 장난이나 놀림을 보면 그만하자고 말리고, 해결이 안 되면 선생님께 알려요. 친구 이름은 선생님께만 말하고 기록에는 적지 않아요.",proofMode: "result"},
  {key: "police_tablet",jobCode: "police",title: "태블릿 바른 사용 지킴",description: "태블릿으로 유튜브를 보거나 딴짓하는 친구에게 '지금 할 일로 돌아가자'라고 한 번 말해 줘요. 계속하면 선생님께만 알려요. 태블릿을 빼앗거나 만지지 않고, 기록에 친구 이름을 적지 않아요.",proofMode: "checklist"},
  {key: "police_patrol",jobCode: "police",title: "하교 전 안전 순찰",description: "하교 전에 교실과 복도에 떨어진 물건, 미끄러운 곳, 위험한 것이 없는지 살펴요.",proofMode: "checklist"},
  {key: "environment_recycle",jobCode: "environment",title: "1인1역 검사표 확인(비서)",description: "매일 12시 45분까지 1인1역 검사표로 친구들이 맡은 역할을 했는지 확인하고 선생님께 제출해요. 빠진 친구에게는 부드럽게 알려 줘요.",proofMode: "checklist"},
  {key: "environment_improve",jobCode: "environment",title: "교실 쓰레기 줍기",description: "쉬는 시간이나 하교 전에 교실 바닥과 사물함 주변의 쓰레기를 줍고, 어디에 쓰레기가 많았는지 적어요.",proofMode: "checklist"},
  {key: "environment_plant",jobCode: "environment",title: "자리 정돈",description: "하교 전에 친구들 의자를 책상 안으로 넣고, 책상 위에 남은 물건과 바닥에 떨어진 학용품을 정돈해요.",proofMode: "checklist"},
  {key: "environment_check",jobCode: "environment",title: "교실 환경 점검",description: "한 주에 한 번 교실 바닥, 책상 위, 사물함 정리 상태를 체크리스트로 살피고 지난주보다 나아진 점과 아쉬운 점을 적어요.",proofMode: "checklist"},
  {key: "facility_check",jobCode: "facility",title: "책상·의자 안전 점검",description: "흔들리는 책상·의자, 날카로운 모서리가 없는지 살피고 점검 결과를 기록해요.",proofMode: "checklist"},
  {key: "facility_report",jobCode: "facility",title: "고장·불편 신고",description: "고장 나거나 불편한 곳을 찾아 사진·그림과 함께 선생님이나 엔지니어에게 알려요.",proofMode: "photo"},
  {key: "facility_lights",jobCode: "facility",title: "전등·냉난방기 끄기",description: "이동 수업이나 하교 때 교실 전등과 냉난방기를 껐는지 확인해요. (창문은 1인1역, TV·컴퓨터는 엔지니어가 맡아요)",proofMode: "checklist"},
  {key: "facility_rows",jobCode: "facility",title: "공용 물품 점검",description: "가위·테이프·보드마커처럼 함께 쓰는 물건이 모자라거나 망가졌는지 세어 보고 선생님께 알려요.",proofMode: "checklist"},
  {key: "librarian_library_management",jobCode: "librarian",title: "학급문고 정리",description: "학급문고 책이 제자리에 있는지 살피고, 거꾸로 꽂히거나 찢어진 책을 정리해요.",proofMode: "checklist"},
  {key: "librarian_book_recommendation",jobCode: "librarian",title: "이번 주 추천 책",description: "친구가 읽을 만한 책 한 권을 골라 추천하는 까닭을 짧게 소개 카드로 써요.",proofMode: "result"},
  {key: "librarian_lending",jobCode: "librarian",title: "대출 공책 만들기·기록",description: "학급문고 대출 공책을 만들고, 빌려 가고 돌려준 책을 적어요. 반납할 날짜는 칠판 한쪽에 적어 둬요.",proofMode: "checklist"},
  {key: "librarian_reading",jobCode: "librarian",title: "아침 독서 도우미",description: "아침 독서 시간 시작을 알리고, 책이 없는 친구에게 학급문고에서 골라 줘요.",proofMode: "peer"},
];

export const PROOF_MODE_LABEL: Record<string, string> = {
  photo: "결과물 사진 또는 링크", result: "만든 결과물 설명", peer: "도움받은 친구 이름", checklist: "점검한 내용", system: "기록 확인",
};

export async function ensureCatalog(db: Db): Promise<void> {
  await db.insert(jobWorlds).values([...JOB_WORLDS]).onConflictDoUpdate({
    target: jobWorlds.key, set: { name: sql`excluded.name`, description: sql`excluded.description`, sortOrder: sql`excluded.sort_order` },
  });
  await db.insert(jobs).values(JOBS.map((job) => ({ ...job, active: job.active ?? true, salary: ECONOMY.weeklySalary }))).onConflictDoUpdate({
    target: jobs.code,
    set: { worldKey: sql`excluded.world_key`, title: sql`excluded.title`, description: sql`excluded.description`, icon: sql`excluded.icon`, competencies: sql`excluded.competencies`, salary: sql`excluded.salary`, active: sql`excluded.active` },
  });
  await db.insert(basicJobTasks).values(BASIC_TASKS.map((task, index) => ({ ...task, sortOrder: index }))).onConflictDoUpdate({
    target: basicJobTasks.key,
    set: { jobCode: sql`excluded.job_code`, title: sql`excluded.title`, description: sql`excluded.description`, proofMode: sql`excluded.proof_mode`, sortOrder: sql`excluded.sort_order` },
  });
}
