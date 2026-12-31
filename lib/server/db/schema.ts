// Future Odyssey DB 스키마 (Postgres). 운영은 Supabase, 개발·테스트는 PGlite.
// 모든 테이블은 서버만 접근한다. Supabase에서는 RLS를 켜고 정책을 두지 않아 공개 키로는 읽을 수 없다(drizzle/0000_init.sql 끝부분).
import { sql } from "drizzle-orm";
import { bigserial, boolean, customType, date, integer, jsonb, pgSchema, primaryKey, smallint, text, timestamp, uniqueIndex, uuid, index } from "drizzle-orm/pg-core";

/**
 * 새 앱 전용 공간. 예전 앱이 같은 Supabase의 public에 이름이 같은 표(classrooms, jobs, seats …)를 쓰고 있어 섞이지 않게 나눈다.
 * 새 표도 반드시 odyssey.table(…)로 만들고, 마이그레이션에 RLS 켜기를 함께 넣는다.
 */
export const odyssey = pgSchema("odyssey");
/** 적용한 마이그레이션 기록 표 이름(drizzle 스키마). 다른 앱의 기록과 섞이지 않게 따로 둔다 */
export const MIGRATIONS_TABLE = "odyssey_migrations";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const classrooms = odyssey.table("classrooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  classCode: text("class_code").notNull().unique(),
  name: text("name").notNull(),
  /** 항해 시작일(월요일). 비어 있으면 출항 준비 중 */
  startDate: date("start_date"),
  createdAt: createdAt(),
});

export const teachers = odyssey.table("teachers", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  accountStatus: text("account_status").notNull().default("active"),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("teachers_class_name_idx").on(t.classId, t.displayName)]);

export const students = odyssey.table("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** 내부 인증용 고유 ID. 이름은 고유키로 쓰지 않는다 */
  authUserId: uuid("auth_user_id").notNull().unique().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  studentNumber: integer("student_number").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull().default("student"),
  firstLogin: boolean("first_login").notNull().default(true),
  /** active | disabled */
  accountStatus: text("account_status").notNull().default("active"),
  /** 선생님이 화면을 시험하는 계정: 잠금이 없고 돈이 떨어지지 않으며, 우리 반 합계·정원·자리 섞기에서 빠진다 */
  tester: boolean("tester").notNull().default(false),
  /** 기본직업(jobs.code). 비어 있으면 아직 고르지 않음 */
  jobCode: text("job_code").references(() => jobs.code),
  onboarded: boolean("onboarded").notNull().default(false),
  /** 이름 옆에 보여 줄 대표 배지(받은 배지만) */
  displayedBadgeKey: text("displayed_badge_key"),
  /** 캐릭터 모습(lib/odyssey/world.ts AVATAR_*) */
  avatarHair: text("avatar_hair").notNull().default("short"),
  avatarBackground: text("avatar_background").notNull().default("sky"),
  cash: integer("cash").notNull().default(0),
  savings: integer("savings").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("students_class_number_idx").on(t.classId, t.studentNumber),
  index("students_class_name_idx").on(t.classId, t.displayName),
]);

/** PIN 해시. 일반 데이터 테이블과 분리하고, 어떤 화면 응답에도 싣지 않는다. */
export const credentials = odyssey.table("credentials", {
  userId: uuid("user_id").primaryKey(),
  /** student | teacher */
  role: text("role").notNull(),
  pinHash: text("pin_hash").notNull(),
  /** 교사가 발급한 임시 PIN인지 */
  temporary: boolean("temporary").notNull().default(true),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: updatedAt(),
});

export const sessions = odyssey.table("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  role: text("role").notNull(),
  userId: uuid("user_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const studentProgress = odyssey.table("student_progress", {
  studentId: uuid("student_id").primaryKey().references(() => students.id, { onDelete: "cascade" }),
  growthStage: smallint("growth_stage").notNull().default(1),
  /** 교사가 조정한 성장단계(예외). 있으면 이 값을 보여 준다 */
  stageOverride: smallint("stage_override"),
  /** 학생이 레벨업 축하를 본 레벨. 지금 레벨이 이보다 높으면 한 번 축하한다 */
  levelSeen: smallint("level_seen").notNull().default(1),
  basicTasksConfirmed: integer("basic_job_tasks_completed").notNull().default(0),
  postingsCompleted: integer("jobs_completed").notNull().default(0),
  uniqueJobCategoriesExperienced: integer("unique_job_categories_experienced").notNull().default(0),
  firstSalaryReceived: boolean("first_salary_received").notNull().default(false),
  firstSavingDone: boolean("first_saving_completed").notNull().default(false),
  savingGoalReached: boolean("saving_goal_reached").notNull().default(false),
  donationCount: integer("donation_count").notNull().default(0),
  totalDonation: integer("total_donation").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const featureUnlocks = odyssey.table("feature_unlocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  featureKey: text("feature_key").notNull(),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  unlockReason: text("unlock_reason").notNull(),
  /** 교사가 다시 잠근 경우 true. 자동 규칙이 다시 열지 않는다 */
  teacherLocked: boolean("teacher_locked").notNull().default(false),
  /** 학생이 해금 축하를 본 시각 */
  seenAt: timestamp("seen_at", { withTimezone: true }),
}, (t) => [uniqueIndex("feature_unlocks_student_feature_idx").on(t.studentId, t.featureKey)]);

/** 받은 배지. 경험의 기록이라 한 번 받으면 지우지 않는다(lib/odyssey/badges.ts) */
export const studentBadges = odyssey.table("student_badges", {
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  badgeKey: text("badge_key").notNull(),
  /** 받은 날(항해 몇째 날) */
  day: integer("day").notNull(),
  awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
  /** 학생이 배지 축하를 본 시각 */
  seenAt: timestamp("seen_at", { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.studentId, t.badgeKey] })]);

/** 마이룸에 놓은 소품. 자리(slot)마다 하나, 기본 소품은 저장하지 않는다(lib/odyssey/world.ts) */
export const studentRoom = odyssey.table("student_room", {
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  slot: text("slot").notNull(),
  itemKey: text("item_key").notNull(),
  equippedAt: timestamp("equipped_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.studentId, t.slot] })]);

/** 우리 반 공동체 목표. 진행 중인 목표는 학급에 하나뿐 */
export const communityGoals = odyssey.table("community_goals", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  targetAmount: integer("target_amount").notNull(),
  /** 모든 학생이 이 횟수만큼 참여해야 달성 */
  minDonations: integer("min_donations_per_student").notNull().default(2),
  /** 선생님이 보탠 금액. 목표 금액에만 더하고 참여 횟수에는 넣지 않는다 */
  teacherAmount: integer("teacher_amount").notNull().default(0),
  /** active | achieved */
  status: text("status").notNull().default("active"),
  achievedAt: timestamp("achieved_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("community_goals_class_idx").on(t.classId), uniqueIndex("community_goals_one_active_idx").on(t.classId).where(sql`status = 'active'`)]);

export const donations = odyssey.table("donations", {
  id: uuid("id").primaryKey().defaultRandom(),
  goalId: uuid("goal_id").notNull().references(() => communityGoals.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  createdAt: createdAt(),
}, (t) => [index("donations_goal_student_idx").on(t.goalId, t.studentId)]);

export const jobWorlds = odyssey.table("job_worlds", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const jobs = odyssey.table("jobs", {
  code: text("code").primaryKey(),
  worldKey: text("world_key").notNull().references(() => jobWorlds.key),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("✦"),
  salary: integer("salary").notNull().default(800),
  /** 기본업무를 확인받을 때 쌓이는 역량 점수 */
  competencies: jsonb("competencies").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
  active: boolean("active").notNull().default(true),
});

export const basicJobTasks = odyssey.table("basic_job_tasks", {
  key: text("key").primaryKey(),
  jobCode: text("job_code").notNull().references(() => jobs.code),
  title: text("title").notNull(),
  description: text("description").notNull(),
  /** act | photo | result | peer | checklist | system */
  proofMode: text("proof_mode").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  icon: text("icon").notNull().default("✏️"),
  /** use: 지금 쓰는 업무 | reserve: 쉬는 후보 | retired: 옛 업무(지난 기록용) */
  status: text("status").notNull().default("use"),
  /** 매일 가장 먼저 하는 고정 업무 */
  required: boolean("required").notNull().default(false),
  /** 이 요일에만 하는 업무(1=월 … 5=금) */
  weekday: smallint("weekday"),
  /** 두 명이 함께하는 업무 */
  pair: boolean("pair").notNull().default(false),
});

/** 학급에서 선생님이 바꿔 넣거나 쉬게 한 업무. 없으면 basic_job_tasks.status를 따른다 */
export const classTaskChoices = odyssey.table("class_task_choices", {
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  taskKey: text("task_key").notNull().references(() => basicJobTasks.key),
  active: boolean("active").notNull(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.classId, t.taskKey] })]);

export const taskSubmissions = odyssey.table("task_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  taskKey: text("task_key").notNull().references(() => basicJobTasks.key),
  summary: text("summary").notNull(),
  evidenceUrl: text("evidence_url"),
  /** pending | confirmed | returned */
  status: text("status").notNull().default("pending"),
  /** 확인을 부탁한 친구. 비어 있으면 선생님이 확인한다 */
  verifierStudentId: uuid("verifier_student_id").references(() => students.id, { onDelete: "set null" }),
  day: integer("day").notNull(),
  week: integer("week").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewerId: uuid("reviewer_id"),
  feedback: text("feedback"),
}, (t) => [index("task_submissions_student_idx").on(t.studentId), index("task_submissions_status_idx").on(t.status), index("task_submissions_verifier_idx").on(t.verifierStudentId)]);

/** 학급별 직업 주급. 없으면 jobs.salary를 쓴다 */
export const classJobSalaries = odyssey.table("class_job_salaries", {
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  jobCode: text("job_code").notNull().references(() => jobs.code),
  salary: integer("salary").notNull(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.classId, t.jobCode] })]);

/** 이번 주 생각. 본인과 선생님만 본다(마지막 주 문장은 수료 카드에 들어감) */
export const weeklyReflections = odyssey.table("weekly_reflections", {
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  week: integer("week").notNull(),
  body: text("body").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.studentId, t.week] })]);

/** 돈 원장. 모든 금액 변화는 여기에 한 줄씩 남는다 */
export const transactions = odyssey.table("transactions", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  /** first_salary | salary | job_reward | rent | saving | withdrawal | interest | donation | adjustment */
  kind: text("kind").notNull(),
  cashDelta: integer("cash_delta").notNull().default(0),
  savingsDelta: integer("savings_delta").notNull().default(0),
  cashAfter: integer("cash_after").notNull(),
  savingsAfter: integer("savings_after").notNull(),
  memo: text("memo").notNull().default(""),
  /** 같은 일이 두 번 반영되지 않도록 하는 키 */
  idempotencyKey: text("idempotency_key").unique(),
  createdAt: createdAt(),
}, (t) => [index("transactions_student_idx").on(t.studentId)]);

export const competencyEvents = odyssey.table("competency_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  competencyKey: text("competency_key").notNull(),
  points: integer("points").notNull(),
  source: text("source").notNull(),
  createdAt: createdAt(),
}, (t) => [index("competency_events_student_idx").on(t.studentId)]);

export const weeklySettlements = odyssey.table("weekly_settlements", {
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  week: integer("week").notNull(),
  settledAt: timestamp("settled_at", { withTimezone: true }).notNull().defaultNow(),
  settledBy: uuid("settled_by"),
}, (t) => [primaryKey({ columns: [t.classId, t.week] })]);

/** 교사가 확인할 일(주급 미지급, 주거비 부족 등) */
export const teacherFlags = odyssey.table("teacher_flags", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  sourceKey: text("source_key").unique(),
  createdAt: createdAt(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

/** 교실 자리. 주거비(주 단위)는 자리 종류에 따라 다르다. 한 자리에 한 명만 */
export const seats = odyssey.table("seats", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  /** standard | window | wide (lib/odyssey/config.ts SEAT_KINDS) */
  kind: text("kind").notNull().default("standard"),
  weeklyRent: integer("weekly_rent").notNull(),
  occupantId: uuid("occupant_id").unique().references(() => students.id, { onDelete: "set null" }),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("seats_class_label_idx").on(t.classId, t.label)]);

/** 자리 신청. 실제 앉는 자리가 바뀌므로 선생님이 승인한다 */
export const seatRequests = odyssey.table("seat_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  seatId: uuid("seat_id").notNull().references(() => seats.id, { onDelete: "cascade" }),
  /** pending | approved | rejected | cancelled */
  status: text("status").notNull().default("pending"),
  createdAt: createdAt(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, (t) => [index("seat_requests_class_status_idx").on(t.classId, t.status)]);

/** 일자리 공고: 기본직업이 아닌 다른 직업의 일을 해 보고 보수를 받는다 */
export const postings = odyssey.table("postings", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("🧭"),
  /** 어느 직업 세계의 일인지. 3단계 전에 만든 공고는 비어 있을 수 있다 */
  worldKey: text("world_key").references(() => jobWorlds.key),
  reward: integer("reward").notNull(),
  capacity: integer("capacity").notNull().default(1),
  competencies: jsonb("competencies").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
  /** open | closed */
  status: text("status").notNull().default("open"),
  /** 직업별 업무에서 뽑아 보낸 공고면 그 업무와 보낸 날. 직접 만든 공고는 업무가 비어 있다. 공고는 올린 날(postedOn, 없으면 createdAt)에만 보인다 */
  taskKey: text("task_key"),
  postedOn: date("posted_on", { mode: "string" }),
  /** 이 학생들에게만 보이는 공고(학생 id). 비어 있으면(null) 우리 반 모두 */
  targets: jsonb("targets").$type<string[]>(),
  createdBy: uuid("created_by"),
  createdAt: createdAt(),
}, (t) => [index("postings_class_idx").on(t.classId)]);

/** 선생님이 저장해 둔 공고 템플릿. 같은 이름은 하나만 */
export const postingTemplates = odyssey.table("posting_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull().default("🧭"),
  worldKey: text("world_key").notNull().references(() => jobWorlds.key),
  reward: integer("reward").notNull(),
  capacity: integer("capacity").notNull().default(1),
  competencies: jsonb("competencies").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("posting_templates_class_title_idx").on(t.classId, t.title)]);

/** 공고 지원·수행 기록. working → submitted → confirmed (돌려보내면 다시 working) / cancelled */
export const postingApplications = odyssey.table("posting_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  postingId: uuid("posting_id").notNull().references(() => postings.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("working"),
  summary: text("summary"),
  evidenceUrl: text("evidence_url"),
  day: integer("day").notNull(),
  week: integer("week").notNull(),
  feedback: text("feedback"),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, (t) => [uniqueIndex("posting_applications_posting_student_idx").on(t.postingId, t.studentId), index("posting_applications_student_idx").on(t.studentId)]);

/** 꿈 상점 상품(간식 등). 선생님이 학급마다 올린다. stock은 남은 수량 */
export const shopItems = odyssey.table("shop_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("🍬"),
  description: text("description").notNull().default(""),
  price: integer("price").notNull(),
  stock: integer("stock").notNull().default(0),
  /** 한 학생이 한 주에 살 수 있는 개수. 0이면 제한 없음 */
  weeklyLimit: integer("weekly_limit").notNull().default(1),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("shop_items_class_idx").on(t.classId)]);

/** 꿈 상점 구매. 학생은 자기 구매만, 선생님은 학급 전체를 본다. waiting → given(건네줌) | refunded(돌려줌) */
export const shopOrders = odyssey.table("shop_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").notNull().references(() => shopItems.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  /** 산 때의 이름·가격(나중에 상품을 고쳐도 기록은 그대로) */
  itemName: text("item_name").notNull(),
  itemIcon: text("item_icon").notNull(),
  price: integer("price").notNull(),
  week: integer("week").notNull(),
  status: text("status").notNull().default("waiting"),
  createdAt: createdAt(),
  handledAt: timestamp("handled_at", { withTimezone: true }),
}, (t) => [index("shop_orders_class_status_idx").on(t.classId, t.status), index("shop_orders_student_idx").on(t.studentId, t.week)]);

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** 업무·공고 기록에 붙인 사진(작게 줄인 JPEG). 기록 하나에 한 장 */
export const workPhotos = odyssey.table("work_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  submissionId: uuid("submission_id").unique().references(() => taskSubmissions.id, { onDelete: "cascade" }),
  applicationId: uuid("application_id").unique().references(() => postingApplications.id, { onDelete: "cascade" }),
  data: bytea("data").notNull(),
  createdAt: createdAt(),
}, (t) => [index("work_photos_student_idx").on(t.studentId)]);

/** 오늘의 게임: 선생님이 올린 교육용 게임 링크. 업무를 확인받은 학생에게만 주소를 보낸다 */
export const gameLinks = odyssey.table("game_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classrooms.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  description: text("description").notNull().default(""),
  active: boolean("active").notNull().default(true),
  /** 마지막으로 '오늘의 게임'이 된 날. 오늘 날짜면 오늘의 게임이다 */
  pickedOn: date("picked_on", { mode: "string" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("game_links_class_idx").on(t.classId)]);
