// 직업별 기본업무. 지금 쓰는 업무와 쉬는 후보(reserve), 업무끼리의 이어받기 연결을 함께 둔다.
// 정한 까닭은 docs/SUCCESS_FORMULA.md. 학급마다 바꿔 쓴 것은 DB(class_task_choices)에 남는다.

export type TaskSeed = {
  key: string; jobCode: string; icon: string; title: string; description: string;
  /** act | checklist | peer | photo | result */
  proofMode: string;
  /** 쉬는 후보: 선생님이 바꿔 넣을 때까지 학생에게 보이지 않는다 */
  reserve?: boolean;
  /** 이 직업이 매일 가장 먼저 하는 고정 업무 */
  required?: boolean;
  /** 이 요일에만 하는 업무(1=월 … 5=금) */
  weekday?: number;
  /** 두 명이 함께해야 하는 업무 */
  pair?: boolean;
};

/** 하루 하나가 기본, 다른 업무를 하나 더 확인받으면 보너스 */
export const DAILY = { goal: 1, limit: 2, extraReward: 30 } as const;
/** 이어받기 추천은 하루에 이만큼만 보여 준다 */
export const MAX_PASSED = 2;

export const TASKS: TaskSeed[] = [
  // 은행원
  { key: "bank_guide", jobCode: "banker", icon: "🐷", title: "저축 권유하기", description: "친구 한 명에게 같이 저축해 보자고 권하고, 이자가 어떻게 붙는지 알려 줘요. 얼마를 모았는지 묻지 않고, 싫다고 하면 한 번만 권해요.", proofMode: "peer" },
  { key: "bank_news", jobCode: "banker", icon: "📣", title: "오늘의 은행 소식", description: "우리 반 저축 합계가 어제보다 늘었는지 친구들에게 한마디로 알려요.", proofMode: "act" },
  { key: "bank_quiz", jobCode: "banker", icon: "❓", title: "오늘의 돈 퀴즈", description: "500꿈을 저축하면 이자가 얼마인지처럼 이자 문제를 하나 내요.", proofMode: "peer" },
  { key: "bank_count", jobCode: "banker", icon: "🧮", title: "주급 계산 도우미", description: "친구의 주급에서 주거비를 빼면 얼마가 남는지 함께 계산해요.", proofMode: "peer" },
  { key: "bank_goal", jobCode: "banker", icon: "🎯", title: "저축 목표 세워 주기", description: "친구 한 명에게 갖고 싶은 것을 묻고 며칠 모아야 하는지 계산해 줘요.", proofMode: "peer", reserve: true },
  { key: "bank_review", jobCode: "banker", icon: "📒", title: "장부 확인", description: "은행원 창구에서 오늘 저축과 찾기 건수를 살펴봐요.", proofMode: "checklist", reserve: true },
  // 교사
  { key: "teacher_homework", jobCode: "teacher", icon: "📚", title: "과제 모으기", description: "친구들 과제를 번호 순서로 모아 선생님께 드려요. 안 낸 친구는 선생님께만 말해요.", proofMode: "checklist" },
  { key: "teacher_learning_help", jobCode: "teacher", icon: "🧑‍🏫", title: "친구 가르쳐 주기", description: "어려워하는 친구 한 명에게 한 문제를 푸는 순서대로 알려 줘요. 답만 알려 주지 않아요.", proofMode: "peer" },
  { key: "teacher_quiz", jobCode: "teacher", icon: "💡", title: "복습 퀴즈 한 문제", description: "어제 배운 것으로 친구 세 명에게 한 문제를 내고, 틀리면 까닭을 알려 줘요.", proofMode: "peer" },
  { key: "teacher_lesson", jobCode: "teacher", icon: "✏️", title: "오늘 배운 것 한 줄 알려 주기", description: "오늘 꼭 기억할 것 하나를 친구 한 명에게 한 문장으로 말해 줘요. 친구가 자기 말로 다시 말하면 끝이에요.", proofMode: "peer" },
  { key: "teacher_morning", jobCode: "teacher", icon: "☀️", title: "아침 활동 진행", description: "아침 활동 시작을 알리고 이끌어요.", proofMode: "act", reserve: true },
  { key: "teacher_exam", jobCode: "teacher", icon: "📝", title: "예상 문제 만들기", description: "시험에 나올 것 같은 문제를 만들어요.", proofMode: "act", reserve: true },
  // 상담사
  { key: "counselor_mood", jobCode: "counselor", icon: "☀️", title: "아침 안부 묻기", description: "기운 없어 보이는 친구 한 명에게 오늘 기분을 물어요.", proofMode: "act" },
  { key: "counselor_listen", jobCode: "counselor", icon: "👂", title: "고민 들어 주기", description: "친구 한 명의 말을 끝까지 듣고, 어떻게 하고 싶은지 물어요. 다치거나 위험한 일은 바로 선생님께 말해요.", proofMode: "act" },
  { key: "counselor_play", jobCode: "counselor", icon: "🙌", title: "같이 놀자 하기", description: "혼자 있는 친구 한 명에게 같이 하자고 물어요. 싫다고 하면 억지로 권하지 않아요.", proofMode: "act" },
  { key: "counselor_peace", jobCode: "counselor", icon: "🤝", title: "화해 돕기", description: "다툰 두 친구가 둘 다 원할 때만, 한 명씩 번갈아 이야기를 들어요. 누가 잘못했는지 정하지 않고, 때리거나 놀린 일이면 바로 선생님께 말해요.", proofMode: "act" },
  { key: "counselor_praise", jobCode: "counselor", icon: "💌", title: "칭찬 쪽지 전하기", description: "오늘 남을 도운 친구 한 명에게 무엇이 고마웠는지 써서 직접 줘요.", proofMode: "peer", reserve: true },
  { key: "counselor_weather", jobCode: "counselor", icon: "⛅", title: "기분 날씨 묻기", description: "친구 세 명에게 기분을 날씨로 말하면 무엇인지 물어요.", proofMode: "act", reserve: true },
  // 목공·제작자
  { key: "maker_repair", jobCode: "maker", icon: "🩹", title: "떨어진 것 고치기", description: "교실을 한 바퀴 돌며 떨어진 이름표나 게시물 하나를 찾아 다시 붙여요.", proofMode: "checklist" },
  { key: "maker_fix", jobCode: "maker", icon: "📔", title: "친구 물건 고쳐 주기", description: "허락을 받고 친구 한 명의 찢어진 책이나 공책을 테이프로 붙여 줘요.", proofMode: "peer" },
  { key: "maker_teach", jobCode: "maker", icon: "🪢", title: "내가 잘하는 만들기 알려 주기", description: "내가 잘 만드는 것 하나를 친구 한 명에게 알려 줘요. 친구가 직접 하나를 완성하면 끝이에요.", proofMode: "peer" },
  { key: "maker_object", jobCode: "maker", icon: "📦", title: "교실 물건 만들기", description: "우리 반이 쓸 물건 하나를 종이나 상자로 만들어요. 며칠에 나눠 만들어도 돼요.", proofMode: "photo" },
  { key: "maker_storage", jobCode: "maker", icon: "🏷️", title: "학용품 칸 정리", description: "가위, 풀, 색연필 칸 중 한 칸을 정리하고 이름표를 붙여요.", proofMode: "checklist", reserve: true },
  { key: "maker_prepare", jobCode: "maker", icon: "✂️", title: "만들기 준비물 나누기", description: "미술 시간 전에 모둠마다 재료를 나눠 줘요.", proofMode: "checklist", reserve: true },
  // 엔지니어
  { key: "engineer_device", jobCode: "engineer", icon: "📺", title: "교실 기기 켜 보기", description: "TV와 컴퓨터를 켜 보고 잘 되는지 선생님께 알려요.", proofMode: "checklist" },
  { key: "engineer_helper", jobCode: "engineer", icon: "📱", title: "태블릿 도우미", description: "태블릿이 잘 안 되는 친구 한 명에게 옆에서 방법을 알려 줘요. 비밀번호와 화면 내용은 보지 않아요.", proofMode: "peer" },
  { key: "engineer_lab", jobCode: "engineer", icon: "🔋", title: "태블릿 충전 점검", description: "충전이 안 된 태블릿을 찾아 충전 줄을 꽂고, 빠진 태블릿은 선생님께 알려요.", proofMode: "checklist" },
  { key: "engineer_tip", jobCode: "engineer", icon: "✨", title: "내가 아는 기능 알려 주기", description: "친구 한 명에게 앱이나 단축키 하나를 알려 줘요.", proofMode: "peer" },
  { key: "engineer_test", jobCode: "engineer", icon: "💡", title: "불편 하나 해결하기", description: "친구 한 명에게 교실에서 불편한 것을 묻고, 해결 방법을 하나 해 봐요.", proofMode: "peer", reserve: true },
  { key: "engineer_design", jobCode: "engineer", icon: "📐", title: "개선 설계도 그리기", description: "더 편한 교실을 그림으로 그려요.", proofMode: "photo", reserve: true },
  // 기자
  { key: "reporter_topic", jobCode: "reporter", icon: "🗞️", title: "내가 잘 아는 소식 전하기", description: "내가 잘 아는 소식 하나를 친구 한 명에게 말해 줘요. 어디서 알게 됐는지도 말해요.", proofMode: "peer" },
  { key: "reporter_interview", jobCode: "reporter", icon: "🎤", title: "친구 인터뷰", description: "허락을 받고 친구 한 명에게 질문 세 가지를 해요. 들은 답을 한 줄로 적어요.", proofMode: "peer" },
  { key: "reporter_photo", jobCode: "reporter", icon: "📷", title: "오늘의 한 장", description: "오늘 우리 반 모습을 사진이나 그림 한 장으로 남기고, 한 줄 설명을 붙여 선생님께 보여 드려요. 사진은 찍히는 친구와 선생님께 허락받아요.", proofMode: "photo" },
  { key: "reporter_headline", jobCode: "reporter", icon: "📢", title: "오늘의 한 줄 뉴스", description: "오늘 우리 반에서 있었던 일 하나를 친구 세 명에게 한 문장으로 전해요.", proofMode: "act" },
  { key: "reporter_notice", jobCode: "reporter", icon: "🔔", title: "내일 준비물 알리기", description: "친구 세 명에게 내일 준비물을 말해 줘요.", proofMode: "act", reserve: true },
  { key: "reporter_news", jobCode: "reporter", icon: "✍️", title: "학급 기사 쓰기", description: "이번 주 있었던 일을 짧은 기사로 써요.", proofMode: "act", reserve: true },
  // 디자이너
  { key: "designer_card", jobCode: "designer", icon: "💛", title: "오늘의 한마디 카드", description: "응원하는 말을 작은 카드에 예쁘게 써서 친구 한 명에게 줘요. 매일 다른 친구에게 줘요.", proofMode: "peer" },
  { key: "designer_decorate", jobCode: "designer", icon: "🖌️", title: "친구 것 꾸며 주기", description: "친구 한 명에게 좋아하는 그림을 묻고, 이름표나 공책 표지를 꾸며 줘요.", proofMode: "peer" },
  { key: "designer_teach", jobCode: "designer", icon: "🎨", title: "내가 잘 그리는 것 알려 주기", description: "내가 잘하는 그림이나 글씨 하나를 친구 한 명에게 알려 줘요. 친구가 직접 하나를 그리면 끝이에요.", proofMode: "peer" },
  { key: "designer_poster", jobCode: "designer", icon: "🖼️", title: "안내 그림 만들기", description: "우리 반에 필요한 안내 하나를 그림으로 만들고, 선생님께 확인받고 붙여요. 며칠에 나눠 만들어도 돼요.", proofMode: "photo" },
  { key: "designer_review", jobCode: "designer", icon: "👀", title: "발표 자료 봐 주기", description: "친구 한 명의 자료에서 더 보기 좋게 할 점 하나를 알려 줘요.", proofMode: "peer", reserve: true },
  { key: "designer_schedule", jobCode: "designer", icon: "🗓️", title: "내일 시간표 카드", description: "내일 시간표를 보기 쉽게 그려 선생님께 드려요.", proofMode: "act", reserve: true },
  // 데이터분석가
  { key: "analyst_data", jobCode: "analyst", icon: "📊", title: "내가 궁금한 것 조사하기", description: "친구 다섯 명에게 하나를 묻고 그래프로 그려 보여 줘요. 몸무게, 성적, 용돈은 묻지 않아요.", proofMode: "act" },
  { key: "analyst_problem", jobCode: "analyst", icon: "🌤️", title: "바깥 날씨 알리기", description: "날씨와 미세먼지를 찾아보고 친구 세 명에게 밖에서 놀기 좋은지 알려요.", proofMode: "act" },
  { key: "analyst_saving", jobCode: "analyst", icon: "📈", title: "우리 반 저축 그래프", description: "은행원에게 반 저축 합계를 듣고 그래프에 점을 하나 찍어요. 어제보다 늘었는지 한 줄로 써요.", proofMode: "act" },
  { key: "analyst_lunch", jobCode: "analyst", icon: "✅", title: "1인1역 그래프", description: "검사표를 보고 잘된 곳 하나와 도움이 필요한 곳 하나를 찾아 선생님께 알려요. 친구 이름은 쓰지 않아요.", proofMode: "act" },
  { key: "analyst_reading", jobCode: "analyst", icon: "📖", title: "인기 책 순위", description: "친구 다섯 명에게 요즘 읽는 책을 묻고 순위를 내요.", proofMode: "act", reserve: true },
  { key: "analyst_graph", jobCode: "analyst", icon: "🔎", title: "그래프 읽는 법 알려 주기", description: "친구 한 명과 그래프 하나를 같이 읽어 봐요.", proofMode: "peer", reserve: true },
  // 행사기획자
  { key: "planner_roles", jobCode: "planner", icon: "🎲", title: "놀이 한 판 열기", description: "친구 세 명 이상을 모아 규칙을 먼저 말해 주고 놀이를 한 판 해요. 끼고 싶은 친구는 누구든 끼워 줘요.", proofMode: "act" },
  { key: "planner_birthday", jobCode: "planner", icon: "🎉", title: "축하할 일 찾기", description: "친구 한 명의 좋은 일을 찾아 주변 친구들과 함께 축하해 줘요.", proofMode: "peer" },
  { key: "planner_teach", jobCode: "planner", icon: "🃏", title: "내가 잘하는 놀이 알려 주기", description: "내가 잘하는 놀이 하나를 친구 한 명에게 알려 주고, 한 판을 끝까지 해 봐요.", proofMode: "peer" },
  { key: "planner_plan", jobCode: "planner", icon: "🗓️", title: "다음 행사 한 걸음", description: "다가오는 행사 준비를 하루에 하나씩 하고 선생님께 말씀드려요.", proofMode: "act" },
  { key: "planner_wish", jobCode: "planner", icon: "💬", title: "하고 싶은 행사 묻기", description: "친구 세 명에게 해 보고 싶은 행사를 물어요.", proofMode: "act", reserve: true },
  { key: "planner_rule", jobCode: "planner", icon: "💡", title: "놀이 규칙 새로 만들기", description: "아는 놀이의 규칙 하나를 바꿔 친구와 해 봐요.", proofMode: "act", reserve: true },
  // 경찰관
  { key: "police_patrol", jobCode: "police", icon: "🛡️", title: "안전 한 바퀴", description: "교실과 복도를 돌며 위험한 것 하나를 찾아요. 치울 수 있으면 치우고, 아니면 선생님께 알려요.", proofMode: "checklist" },
  { key: "police_rule", jobCode: "police", icon: "📣", title: "오늘의 안전 약속", description: "선생님과 상의해서 오늘의 약속을 하나 정하고, 친구 세 명에게 말해 줘요.", proofMode: "act" },
  { key: "police_stop", jobCode: "police", icon: "✋", title: "멈춰! 도와주기", description: "친구를 놀리거나 때리는 모습을 보면 멈추라고 말하고 바로 선생님께 알려요. 몸으로 막거나 끼어들지 않아요.", proofMode: "act" },
  { key: "police_safety", jobCode: "police", icon: "🚶", title: "뛰는 학생 단속하기", description: "교실이나 복도에서 뛰는 친구에게 걸어가자고 말해 줘요. 두 번 이상 단속하면 체크해요. 이름을 적거나 벌주지 않아요.", proofMode: "act" },
  { key: "police_referee", jobCode: "police", icon: "⚖️", title: "놀이 심판", description: "놀이하는 친구들에게 심판이 필요한지 묻고, 규칙을 알려 주며 한 판을 봐 줘요.", proofMode: "act", reserve: true },
  { key: "police_tablet", jobCode: "police", icon: "📱", title: "태블릿 약속 지킴이", description: "친구 세 명에게 태블릿 약속 하나를 알려 줘요.", proofMode: "act", reserve: true },
  // 인사담당자
  { key: "hr_notice", jobCode: "hr", icon: "📋", title: "열린 공고 알려 주기", description: "지금 열린 공고 하나를 친구 한 명에게 알려 줘요. 그 친구가 실제로 그 공고를 하면 체크해요.", proofMode: "peer" },
  { key: "hr_propose", jobCode: "hr", icon: "💡", title: "새 공고 제안하기", description: "우리 반에 필요한 일 하나를 찾아 선생님께 공고로 내면 어떨지 말해요.", proofMode: "act" },
  { key: "hr_help", jobCode: "hr", icon: "🤲", title: "일손 필요한 곳 돕기", description: "친구 한 명에게 맡은 일이 어려운지 묻고, 그 일을 직접 도와줘요.", proofMode: "peer" },
  { key: "hr_absent", jobCode: "hr", icon: "🪑", title: "빈자리 채우기", description: "결석한 친구의 1인1역을 하루 맡아 줄 친구 한 명을 찾아요. 결석한 까닭은 묻거나 퍼뜨리지 않아요.", proofMode: "peer" },
  { key: "hr_match", jobCode: "hr", icon: "🔎", title: "어울리는 일 추천하기", description: "친구 한 명에게 잘하는 것을 묻고 어울리는 공고를 하나 권해요.", proofMode: "peer", reserve: true },
  { key: "hr_star", jobCode: "hr", icon: "🌟", title: "오늘의 일꾼 찾기", description: "맡은 일을 잘한 친구 한 명에게 무엇이 좋았는지 말해 줘요.", proofMode: "peer", reserve: true },
  // 환경관리사
  { key: "environment_recycle", jobCode: "environment", icon: "✅", title: "1인1역 확인하기", description: "환경관리사 두 명 모두 매일 하는 기본 업무예요. 검사표로 친구들이 맡은 역할을 했는지 확인해 선생님께 드려요. 빠진 친구에게는 부드럽게 알려 줘요. 검사표를 다 채우면 체크해요.", proofMode: "checklist", required: true },
  { key: "environment_improve", jobCode: "environment", icon: "🧹", title: "쓰레기 줍기", description: "교실 바닥과 사물함 주변의 쓰레기를 주워요. 하루에 세 번 하면 체크해요.", proofMode: "checklist" },
  { key: "environment_plant", jobCode: "environment", icon: "🪑", title: "자리 정돈 도와주기", description: "친구 한 명과 함께 책상과 바닥을 정리해요. 한 자리가 깨끗해지면 체크해요.", proofMode: "peer" },
  { key: "environment_air", jobCode: "environment", icon: "🪟", title: "교실 공기 바꾸기", description: "두 명이 함께 해요. 미세먼지를 보고 선생님께 여쭤본 뒤 창문을 열고, 한 교시(40분) 뒤에 닫으면 체크해요. 창밖으로 몸을 내밀지 않아요.", proofMode: "peer", pair: true },
  { key: "environment_sort", jobCode: "environment", icon: "♻️", title: "분리배출 바로잡기", description: "잘못 버린 것을 세 개 이상 맞는 통으로 옮겨요.", proofMode: "checklist", reserve: true },
  { key: "environment_clean", jobCode: "environment", icon: "✨", title: "깨끗한 자리 칭찬하기", description: "가장 깨끗한 자리를 찾아 그 친구에게 말해 줘요.", proofMode: "peer", reserve: true },
  // 시설관리자
  { key: "facility_check", jobCode: "facility", icon: "🔍", title: "고장 난 곳 찾기(교실)", description: "교실의 책상, 의자, 사물함이 흔들리거나 부서졌는지 살펴보고, 고장 난 곳은 선생님께 알려요. 세 곳을 살펴보면 체크해요.", proofMode: "checklist" },
  { key: "facility_school", jobCode: "facility", icon: "🏫", title: "고장 난 곳 찾기(학교)", description: "복도나 화장실처럼 함께 쓰는 곳을 살펴보고, 고장 난 곳은 어디인지 선생님께 알려요. 두 곳을 살펴보면 체크해요.", proofMode: "checklist" },
  { key: "facility_lights", jobCode: "facility", icon: "💡", title: "불 끄고 문 닫기", description: "교실을 비울 때 남은 친구가 없는지 보고 불과 냉난방기를 끄고 문을 닫아요. 두 번 하면 체크해요.", proofMode: "checklist" },
  { key: "facility_line", jobCode: "facility", icon: "📏", title: "책상 줄 맞추기", description: "비뚤어진 책상을 앞뒤로 반듯하게 맞춰요. 모든 줄이 맞으면 체크해요.", proofMode: "checklist" },
  { key: "facility_rows", jobCode: "facility", icon: "🧺", title: "함께 쓰는 물건 세기", description: "가위나 공 등 한 종류를 세어 보고 없는 것을 찾아와요. 개수가 맞거나 선생님께 알리면 체크해요.", proofMode: "checklist", reserve: true },
  { key: "facility_repair", jobCode: "facility", icon: "🔧", title: "수리 이어 주기", description: "고장 난 것 하나를 고칠 친구나 선생님께 전하고, 고쳐진 것을 확인해요.", proofMode: "act", reserve: true },
  { key: "facility_return", jobCode: "facility", icon: "↩️", title: "빌려 간 물건 돌려받기", description: "친구 한 명에게 빌려 간 물건을 받아 제자리에 둬요.", proofMode: "peer", reserve: true },
  // 사서
  { key: "librarian_reading", jobCode: "librarian", icon: "📖", title: "아침 독서 열기", description: "사서 두 명 모두 매일 하는 기본 업무예요. 독서 시작을 알리고 먼저 책을 펴요. 독서가 끝나면 체크해요.", proofMode: "act", required: true },
  { key: "librarian_book_recommendation", jobCode: "librarian", icon: "🎁", title: "친구에게 책 골라 주기", description: "친구 한 명에게 좋아하는 것을 묻고 어울리는 책을 한 권 권해요. 친구가 실제로 읽기 시작하면 체크해요.", proofMode: "peer" },
  { key: "librarian_trip", jobCode: "librarian", icon: "🚩", title: "도서관 길잡이", description: "월요일 1교시에 책 빌리러 갈 때 줄을 세우고, 도서관에 함께 다녀와요. 모두 교실에 돌아오면 체크해요.", proofMode: "act", weekday: 1 },
  { key: "librarian_lending", jobCode: "librarian", icon: "🔄", title: "빌린 책 챙기기", description: "친구 한 명에게 다 읽은 책을 받아 제자리에 둬요. 한 권이 돌아오면 체크해요.", proofMode: "peer" },
  { key: "librarian_page", jobCode: "librarian", icon: "💛", title: "내가 좋아하는 한 쪽", description: "내가 좋아하는 책에서 재미있는 한 쪽을 친구 한 명에게 읽어 줘요.", proofMode: "peer" },
  { key: "librarian_library_management", jobCode: "librarian", icon: "📚", title: "책 제자리에 꽂기", description: "학급문고에서 잘못 꽂힌 책을 다섯 권 정리해요.", proofMode: "checklist", reserve: true },
  { key: "librarian_intro", jobCode: "librarian", icon: "📣", title: "오늘의 책 소개", description: "책 한 권을 친구 세 명에게 한 문장으로 알려요.", proofMode: "act", reserve: true },
];

/** 앞 업무를 친구가 끝내면 뒤 업무를 권한다. 고민 상담·화해·멈춰!는 친구의 비밀이라 잇지 않는다 */
export const TASK_LINKS: Record<string, string[]> = {
  bank_guide: ["hr_notice"],
  bank_news: ["reporter_headline", "analyst_saving"],
  bank_quiz: ["teacher_learning_help"],
  teacher_lesson: ["bank_quiz", "reporter_headline"],
  teacher_quiz: ["designer_card"],
  teacher_learning_help: ["librarian_book_recommendation"],
  counselor_mood: ["designer_card", "librarian_book_recommendation"],
  counselor_play: ["reporter_photo"],
  maker_repair: ["facility_check", "designer_poster"],
  maker_fix: ["designer_decorate"],
  maker_teach: ["reporter_interview"],
  maker_object: ["designer_poster", "reporter_headline"],
  engineer_device: ["facility_lights"],
  engineer_tip: ["reporter_photo", "analyst_data"],
  reporter_topic: ["librarian_book_recommendation"],
  reporter_interview: ["designer_decorate", "librarian_book_recommendation", "hr_notice"],
  reporter_photo: ["engineer_tip"],
  reporter_headline: ["analyst_data"],
  designer_poster: ["maker_repair", "police_rule"],
  designer_teach: ["reporter_interview"],
  designer_card: ["counselor_mood"],
  analyst_data: ["reporter_headline", "designer_poster"],
  analyst_problem: ["environment_air", "police_rule", "counselor_play"],
  analyst_saving: ["bank_news", "bank_guide"],
  analyst_lunch: ["environment_improve", "hr_help"],
  police_patrol: ["facility_school", "environment_improve", "maker_repair"],
  police_rule: ["designer_poster", "reporter_headline"],
  police_safety: ["designer_poster"],
  hr_notice: ["reporter_headline"],
  hr_propose: ["reporter_headline"],
  hr_absent: ["environment_recycle"],
  environment_recycle: ["analyst_lunch", "hr_absent", "hr_help"],
  environment_improve: ["maker_object", "designer_poster"],
  environment_plant: ["facility_line"],
  facility_check: ["engineer_device", "police_patrol", "hr_propose"],
  facility_school: ["police_rule"],
  facility_line: ["environment_improve"],
  librarian_reading: ["reporter_interview"],
  librarian_trip: ["police_safety", "analyst_data"],
  librarian_lending: ["maker_fix"],
  librarian_page: ["designer_teach"],
};

export type DoneTask = { taskKey: string; jobTitle: string; at: number };
export type Passed = { taskKey: string; fromTask: string; fromJob: string };

/** 친구들이 끝낸 일(먼저 끝낸 순)에서 내가 이어받을 일을 고른다. mine은 내가 한 일, 그 뒤로 이미 한 업무는 다시 권하지 않는다 */
export function passedTasks(active: string[], friendsDone: DoneTask[], mine: { taskKey: string; at: number }[]): Passed[] {
  const found = new Map<string, Passed & { at: number }>();
  for (const done of [...friendsDone].sort((a, b) => a.at - b.at)) {
    for (const key of TASK_LINKS[done.taskKey] ?? []) if (active.includes(key) && !found.has(key)) found.set(key, { taskKey: key, fromTask: done.taskKey, fromJob: done.jobTitle, at: done.at });
  }
  return [...found.values()].slice(0, MAX_PASSED).filter((p) => !mine.some((m) => m.taskKey === p.taskKey && m.at >= p.at))
    .map(({ taskKey, fromTask, fromJob }) => ({ taskKey, fromTask, fromJob }));
}

/** 두 주 내리 거의 고르지 않은 업무. 그 직업이 일을 충분히 한 주만 따지고, 고정·요일 업무와 새로 넣은 업무는 뺀다 */
export function rarelyPicked(task: { required: boolean; weekday: number | null; lastWeek: number; weekBefore: number; isNew: boolean }, job: { lastWeek: number; weekBefore: number }): boolean {
  if (task.required || task.weekday || task.isNew) return false;
  return task.lastWeek <= 1 && task.weekBefore <= 1 && job.lastWeek >= 3 && job.weekBefore >= 3;
}

/** 공고로 내지 않는 업무: 은행원 창구 화면을 봐야 해서 다른 직업은 할 수 없다 */
const DESK_ONLY = new Set(["bank_news", "bank_review"]);

/** 공고로 뽑을 수 있는 업무: 쓰는 업무와 쉬는 후보 모두. 담당자가 매일 하는 고정 업무는 빼고, 요일이 정해진 업무는 그날에만 */
export function postingPool(weekday: number): TaskSeed[] {
  return TASKS.filter((t) => !t.required && !DESK_ONLY.has(t.key) && (!t.weekday || t.weekday === weekday));
}

/** 직업마다 하나씩: 아직 안 냈거나 가장 오래전에 낸 업무 가운데서 무작위로 */
export function drawPostings(pool: readonly TaskSeed[], lastPosted: ReadonlyMap<string, string | null>, random: () => number = Math.random): TaskSeed[] {
  return [...new Set(pool.map((t) => t.jobCode))].map((code) => {
    const mine = pool.filter((t) => t.jobCode === code);
    const when = (t: TaskSeed) => lastPosted.get(t.key) ?? "";
    const oldest = mine.map(when).sort()[0];
    const choices = mine.filter((t) => when(t) === oldest);
    return choices[Math.floor(random() * choices.length)];
  });
}
