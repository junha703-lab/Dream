// Future Odyssey 공용 기준값. 숫자를 바꿀 때는 tests/odyssey.test.ts의 경제 시뮬레이션이 통과하는지 확인한다.

/** 항해 기간: 시작일(1주차 월요일)부터 7주차 금요일까지. 2026-12-21 시작이면 2027-02-05에 끝난다 */
export const PROGRAM_WEEKS = 7;
export const PROGRAM_DAYS = (PROGRAM_WEEKS - 1) * 7 + 5;
/** 마지막 주 월요일(항해 일지가 열리는 날) */
export const LAST_WEEK_DAY = (PROGRAM_WEEKS - 1) * 7 + 1;
/** 한국 표준시(UTC+9). 학교 날짜는 항상 이 기준으로 센다. */
export const SCHOOL_UTC_OFFSET_HOURS = 9;

/** 학교에 오지 않는 공휴일(대체공휴일 포함). 주급날·출석 계산에 쓴다. 재량휴업일은 여기에 더한다 */
export const SCHOOL_HOLIDAYS: readonly string[] = [
  "2026-12-25", // 성탄절
  "2027-01-01", // 새해 첫날
  "2027-02-05", // 설 연휴(설날 2월 6일 전날)
  "2027-02-08", // 설 연휴 대체공휴일
  "2027-03-01", // 삼일절
  "2027-05-05", // 어린이날
  "2027-05-13", // 부처님오신날
  "2027-08-16", // 광복절 대체공휴일
  "2027-09-14", "2027-09-15", "2027-09-16", // 추석
  "2027-10-04", // 개천절 대체공휴일
  "2027-10-11", // 한글날 대체공휴일
  "2027-12-27", // 성탄절 대체공휴일
];

export const ECONOMY = {
  /** 주급날(그 주 마지막 등교일) 정산 때 받는 주급(그 주 기본업무를 1회 이상 확인받은 경우) */
  weeklySalary: 1000,
  /** 평일 등교해서 출석하면 받는 꿈. 5일 다 오면 250꿈(주급의 1/4) */
  attendanceReward: 50,
  /** 출석할 수 있는 시간(학교 시각, 시) — 집에서 미리 누르지 않도록 */
  attendanceHours: { from: 7, to: 16 },
  /** 주급날 정산 때 저축에 붙는 이자 비율 */
  weeklyInterestRate: 0.05,
  /** 주거비(세금): 자리가 있는 학생이 매주 똑같이 내는 돈. 어느 자리든 같다. 한 주 수입(주급+출석 1,250)의 약 1/3, 출석만으로는 못 낸다 */
  weeklyRent: 400,
  /** 자리 선점비: 원하는 자리로 옮길 때 한 번 내는 돈(자리 바꾸는 날에 낸다). 한 주 넘게 모아야 하는 비싼 값 */
  seatClaimFee: 1500,
  /** 1주차는 인턴 주간: 업무를 배우는 주라 주급이 없고(출석 꿈은 받음), 이 주차부터 주급을 준다 */
  salaryStartsWeek: 2,
  /** 주거비는 이 주차부터 낸다(주급날부터 선생님이 걷는다) */
  rentStartsWeek: 2,
  savingUnit: 100,
  maxSavingPerRequest: 4000,
  /** 마이룸이 열리는 저축 목표. 날짜와 상관없이 닿는 순간 열린다 */
  myRoomSavingGoal: 1000,
  /** '큰 꿈 저금통' 배지를 받는 저축 */
  bigSavingGoal: 2000,
} as const;

/** 자리 바꾸는 날: 이 주차들의 월요일, 모두 세 번 */
export const SEAT_CHANGE_WEEKS = [3, 5, 7] as const;

/** 새 직업 찾기: 이 주차 월요일부터 그 주 동안, 한 사람이 한 번 직접 직업을 바꿀 수 있다 */
export const JOB_CHANGE_WEEK = 5;
/** 한 직업을 함께 할 수 있는 최대 인원 */
export const JOB_CAPACITY = 2;

export const FEATURES = [
  "wallet",
  "bank",
  "housing",
  "job_board",
  "competencies",
  "badges",
  "my_room",
  "community_fund",
  "voyage_log",
] as const;
export type FeatureKey = (typeof FEATURES)[number];

export function isFeatureKey(value: string): value is FeatureKey {
  return (FEATURES as readonly string[]).includes(value);
}

export type FeatureInfo = {
  label: string;
  path: string;
  icon: string;
  /** 해금 때 보여 주는 항해 세계관 문구 */
  voyage: string;
  /** 해금 축하 본문 */
  unlockMessage: string;
  /** 잠금 화면 제목 */
  lockedTitle: string;
  /** 잠금 화면에서 다음 행동 안내 */
  lockedHint: string;
  /** 바닥일 없이 개인 성취로만 열리는 기능 */
  personal: boolean;
};

export const FEATURE_INFO: Record<FeatureKey, FeatureInfo> = {
  wallet: {
    label: "지갑", path: "/s/wallet", icon: "👛", voyage: "첫 항구에 닿았어요",
    unlockMessage: "첫 업무를 확인받았어요! 이제 출석 꿈과 주급을 지갑에서 확인할 수 있어요.",
    lockedTitle: "아직 지갑을 열 수 없어요", lockedHint: "기본직업 업무를 한 번 확인받으면 열려요.", personal: false,
  },
  bank: {
    label: "은행", path: "/s/bank", icon: "🏦", voyage: "든든한 항구를 찾았어요",
    unlockMessage: "은행이 열렸어요. 번 돈의 일부를 저축해 보세요.",
    lockedTitle: "아직 은행을 이용할 수 없어요", lockedHint: "기본업무를 2번 확인받으면 은행이 열려요.", personal: false,
  },
  housing: {
    label: "집·자리", path: "/s/home", icon: "🏠", voyage: "머무를 섬을 발견했어요",
    unlockMessage: "내가 지내는 자리와 주거비를 확인할 수 있어요.",
    lockedTitle: "아직 집·자리 메뉴를 볼 수 없어요", lockedHint: "처음으로 저축하면 열려요.", personal: false,
  },
  job_board: {
    label: "일자리 공고", path: "/s/jobs", icon: "🧭", voyage: "새로운 항로를 발견했습니다!",
    unlockMessage: "새로운 직업의 세계가 열렸어요. 이제 다른 직업의 일에도 도전할 수 있습니다.",
    lockedTitle: "아직 일자리 공고를 볼 수 없어요", lockedHint: "기본업무를 3번 확인받으면 바로 열려요.", personal: false,
  },
  competencies: {
    label: "나의 역량", path: "/s/growth", icon: "🧩", voyage: "나의 지도가 그려지기 시작했어요",
    unlockMessage: "여러 일을 해 보며 쌓인 나의 역량을 처음으로 볼 수 있어요.",
    lockedTitle: "아직 나의 역량을 볼 수 없어요", lockedHint: "선생님이 열어 주면 볼 수 있어요.", personal: false,
  },
  badges: {
    label: "배지", path: "/s/badges", icon: "🎖️", voyage: "항해 기념품을 받았어요",
    unlockMessage: "내가 경험한 활동이 배지로 남아요.",
    lockedTitle: "아직 받은 배지가 없어요", lockedHint: "공고 업무를 끝내거나 저축하는 등 새로운 경험을 하면 배지를 받아요.", personal: true,
  },
  my_room: {
    label: "마이룸", path: "/s/my-room", icon: "🛋️", voyage: "나만의 섬이 생겼어요",
    unlockMessage: "저축 목표를 달성했습니다. 나만의 공간이 열렸어요.",
    lockedTitle: "아직 마이룸을 이용할 수 없습니다", lockedHint: "저축이 목표에 닿으면 그날 바로 열려요.", personal: true,
  },
  community_fund: {
    label: "공동체기금", path: "/s/community", icon: "🤝", voyage: "함께 가는 항로가 열렸어요",
    unlockMessage: "우리 반이 함께 모으는 공동체기금에 참여할 수 있어요.",
    lockedTitle: "아직 공동체기금에 참여할 수 없어요", lockedHint: "공고 업무 1번과 저축 1번을 경험하면 열려요.", personal: false,
  },
  voyage_log: {
    label: "항해 일지", path: "/s/log", icon: "📔", voyage: "항해의 끝이 보여요",
    unlockMessage: "항해 동안 내가 해 본 일과 성장을 돌아볼 수 있어요.",
    lockedTitle: "항해 일지는 마지막 주에 열려요", lockedHint: "마지막 주가 되면 모두에게 열려요.", personal: false,
  },
};

export const COMPETENCIES = [
  { key: "self_management", name: "자기관리", color: "#d75d88", description: "내 삶과 진로를 스스로 계획하고 꾸준히 해 나가는 힘" },
  { key: "knowledge_information", name: "지식정보처리", color: "#8b6cc7", description: "정보를 찾아 정확히 이해하고 문제를 푸는 데 쓰는 힘" },
  { key: "creative_thinking", name: "창의적 사고", color: "#f08a4b", description: "아는 것과 경험을 엮어 새로운 것을 만들어 내는 힘" },
  { key: "aesthetic_emotion", name: "심미적 감성", color: "#e06f8f", description: "느낌과 생각에 공감하고 아름다움을 즐기고 표현하는 힘" },
  { key: "collaborative_communication", name: "협력적 소통", color: "#2a9d75", description: "서로 다른 생각을 듣고 내 생각을 전하며 함께 일하는 힘" },
  { key: "community", name: "공동체", color: "#3f7bd9", description: "우리 모두를 위해 책임감 있게 참여하는 힘" },
] as const;
export type CompetencyKey = (typeof COMPETENCIES)[number]["key"];

/** 직업 세계. 기본직업과 공고가 어느 세계의 일인지 나타낸다 */
export const JOB_WORLDS = [
  { key: "help", name: "사람을 돕는 일", description: "배움과 마음을 살피며 서로의 성장을 돕는 세계", sortOrder: 1 },
  { key: "make", name: "만들고 해결하는 일", description: "아이디어를 만들고 불편을 해결하는 세계", sortOrder: 2 },
  { key: "info", name: "정보와 돈을 다루는 일", description: "정보와 경제 흐름을 정확히 다루는 세계", sortOrder: 3 },
  { key: "express", name: "알리고 표현하는 일", description: "생각과 소식을 매력적으로 전하는 세계", sortOrder: 4 },
  { key: "organize", name: "조직하고 운영하는 일", description: "사람과 일정을 연결해 함께 움직이는 세계", sortOrder: 5 },
  { key: "space", name: "환경과 공간을 관리하는 일", description: "모두가 지내는 공간을 안전하고 쾌적하게 만드는 세계", sortOrder: 6 },
] as const;
export function isWorldKey(value: string): boolean {
  return JOB_WORLDS.some((w) => w.key === value);
}

export const CURRENCY = "꿈";
export function won(amount: number): string {
  return `${amount.toLocaleString("ko-KR")}${CURRENCY}`;
}

/** 한국어 조사: 받침이 있으면 앞, 없으면 뒤(예: josa("지갑", "이", "가") → "지갑이"). ㄹ 받침+"으로"는 "로". */
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const last = word.trim().at(-1) ?? "";
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${word}${withoutFinal}`;
  const final = code % 28;
  if (withFinal === "으로" && final === 8) return `${word}${withoutFinal}`;
  return `${word}${final ? withFinal : withoutFinal}`;
}

/** 자리 종류: 위치 표시일 뿐 주거비는 모두 같다(ECONOMY.weeklyRent) */
export const SEAT_KINDS = {
  standard: { label: "기본 자리", rent: 300, icon: "🪑" },
  window: { label: "창가 자리", rent: 300, icon: "🪟" },
  back: { label: "뒷자리", rent: 300, icon: "🪑" },
  wide: { label: "넓은 자리", rent: 300, icon: "🛋️" },
} as const;
export type SeatKind = keyof typeof SEAT_KINDS;
/** 업무 사진: 긴 쪽을 maxSide로 줄이고, 서버는 maxBytes보다 큰 파일을 받지 않는다 */
export const PHOTO = { maxSide: 1280, maxBytes: 600_000 } as const;

/** 테스트 계정: 현금이 low보다 적어지면 바로 full까지 다시 채운다. earned는 최고 레벨이 되는 경험치 */
export const TESTER = { full: 1_000_000, low: 100_000, earned: 10_000_000, reason: "테스트 계정" } as const;

/** 칠판 왼쪽 선생님 옆자리. 생활 규칙에서만 쓰고, 신청·무작위 배치·직접 배정에서는 뺀다. 학급에 하나 */
export const TEACHER_SEAT = { kind: "teacher", label: "선생님 옆자리" } as const;
export function isSeatKind(value: string): value is SeatKind {
  return Object.hasOwn(SEAT_KINDS, value);
}

/** 일자리 공고 기준 */
export const POSTING = {
  /** 고를 수 있는 보수: 가벼운 일 · 보통 일 · 준비가 필요한 일. 주급(1,000꿈)보다 공고가 더 큰 벌이가 되지 않게 한다 */
  rewards: [150, 200, 250],
  maxCapacity: 10,
  /** 한 학생이 동시에 맡을 수 있는 공고 수(수행 중 + 확인 대기) */
  maxActivePerStudent: 2,
} as const;

/** 선생님이 바로 열 수 있는 공고 예시 */
export const POSTING_TEMPLATES = [
  { icon: "🧺", title: "분실물 상자 정리", worldKey: "info", description: "분실물 상자 물건을 종류별로 정리해 목록을 만들고, 주인을 찾아 돌려줘요.", reward: 200, capacity: 2, competencies: { self_management: 1, community: 1 } },
  { icon: "🔎", title: "잃어버린 물건 찾아 주기", worldKey: "organize", description: "주인 없는 물건 하나의 주인을 찾아 줘요. 주인을 못 찾으면 선생님께 드려요.", reward: 150, capacity: 1, competencies: { community: 1 } },
  { icon: "📔", title: "추억 앨범 한 쪽 만들기", worldKey: "express", description: "이번 주 우리 반에서 있었던 일을 그림과 글로 졸업 추억 앨범 한 쪽에 담아요.", reward: 250, capacity: 2, competencies: { aesthetic_emotion: 1, creative_thinking: 1 } },
  { icon: "📢", title: "아침 안내 방송", worldKey: "express", description: "오늘의 일정과 알림을 정리해서 친구들에게 또박또박 안내해요.", reward: 200, capacity: 1, competencies: { collaborative_communication: 1, knowledge_information: 1 } },
  { icon: "👟", title: "신발장 정리 도우미", worldKey: "space", description: "신발장을 정리하고, 이름표가 떨어진 칸은 다시 붙이거나 선생님께 알려요.", reward: 150, capacity: 2, competencies: { community: 1, self_management: 1 } },
  { icon: "💡", title: "건의 해결 실천", worldKey: "make", description: "건의함에 나온 의견 하나를 골라 직접 해결해 보고, 결과를 친구들에게 알려요.", reward: 250, capacity: 2, competencies: { knowledge_information: 1, creative_thinking: 1 } },
  { icon: "✉️", title: "친구 응원 편지", worldKey: "help", description: "졸업을 앞둔 반 친구 한 명에게 응원과 고마움을 담은 편지를 써서 전해요.", reward: 150, capacity: 2, competencies: { aesthetic_emotion: 1, community: 1 } },
  { icon: "🎂", title: "이달의 생일 축하 준비", worldKey: "organize", description: "이번 달 생일인 친구를 확인하고 축하 노래·편지 같은 축하 순서를 계획해 진행해요.", reward: 250, capacity: 2, competencies: { community: 1, collaborative_communication: 1 } },
  { icon: "🎲", title: "놀이 시간 운영", worldKey: "organize", description: "점심시간에 반 친구들과 함께할 놀이를 정하고, 규칙을 안내해 다 같이 해요.", reward: 200, capacity: 2, competencies: { community: 1, collaborative_communication: 1 } },
] as const;
