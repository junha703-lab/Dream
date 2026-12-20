CREATE SCHEMA "odyssey";
--> statement-breakpoint
CREATE TABLE "odyssey"."basic_job_tasks" (
	"key" text PRIMARY KEY NOT NULL,
	"job_code" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"proof_mode" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."class_job_salaries" (
	"class_id" uuid NOT NULL,
	"job_code" text NOT NULL,
	"salary" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_job_salaries_class_id_job_code_pk" PRIMARY KEY("class_id","job_code")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."classrooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_code" text NOT NULL,
	"name" text NOT NULL,
	"start_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classrooms_class_code_unique" UNIQUE("class_code")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."community_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"target_amount" integer NOT NULL,
	"min_donations_per_student" integer DEFAULT 2 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"achieved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."competency_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"student_id" uuid NOT NULL,
	"competency_key" text NOT NULL,
	"points" integer NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."credentials" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"pin_hash" text NOT NULL,
	"temporary" boolean DEFAULT true NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."donations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"goal_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."feature_unlocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unlock_reason" text NOT NULL,
	"teacher_locked" boolean DEFAULT false NOT NULL,
	"seen_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "odyssey"."job_worlds" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."jobs" (
	"code" text PRIMARY KEY NOT NULL,
	"world_key" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT '✦' NOT NULL,
	"salary" integer DEFAULT 800 NOT NULL,
	"competencies" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."posting_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"posting_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" text DEFAULT 'working' NOT NULL,
	"summary" text,
	"evidence_url" text,
	"day" integer NOT NULL,
	"week" integer NOT NULL,
	"feedback" text,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "odyssey"."posting_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT '🧭' NOT NULL,
	"world_key" text NOT NULL,
	"reward" integer NOT NULL,
	"capacity" integer DEFAULT 1 NOT NULL,
	"competencies" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."postings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT '🧭' NOT NULL,
	"world_key" text,
	"reward" integer NOT NULL,
	"capacity" integer DEFAULT 1 NOT NULL,
	"competencies" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."seat_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"seat_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "odyssey"."seats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"label" text NOT NULL,
	"kind" text DEFAULT 'standard' NOT NULL,
	"weekly_rent" integer NOT NULL,
	"occupant_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seats_occupant_id_unique" UNIQUE("occupant_id")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."student_badges" (
	"student_id" uuid NOT NULL,
	"badge_key" text NOT NULL,
	"day" integer NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone,
	CONSTRAINT "student_badges_student_id_badge_key_pk" PRIMARY KEY("student_id","badge_key")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."student_progress" (
	"student_id" uuid PRIMARY KEY NOT NULL,
	"growth_stage" smallint DEFAULT 1 NOT NULL,
	"stage_override" smallint,
	"basic_job_tasks_completed" integer DEFAULT 0 NOT NULL,
	"jobs_completed" integer DEFAULT 0 NOT NULL,
	"unique_job_categories_experienced" integer DEFAULT 0 NOT NULL,
	"first_salary_received" boolean DEFAULT false NOT NULL,
	"first_saving_completed" boolean DEFAULT false NOT NULL,
	"saving_goal_reached" boolean DEFAULT false NOT NULL,
	"donation_count" integer DEFAULT 0 NOT NULL,
	"total_donation" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."student_room" (
	"student_id" uuid NOT NULL,
	"slot" text NOT NULL,
	"item_key" text NOT NULL,
	"equipped_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_room_student_id_slot_pk" PRIMARY KEY("student_id","slot")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"student_number" integer NOT NULL,
	"display_name" text NOT NULL,
	"role" text DEFAULT 'student' NOT NULL,
	"first_login" boolean DEFAULT true NOT NULL,
	"account_status" text DEFAULT 'active' NOT NULL,
	"job_code" text,
	"onboarded" boolean DEFAULT false NOT NULL,
	"displayed_badge_key" text,
	"avatar_hair" text DEFAULT 'short' NOT NULL,
	"avatar_background" text DEFAULT 'sky' NOT NULL,
	"cash" integer DEFAULT 0 NOT NULL,
	"savings" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "students_auth_user_id_unique" UNIQUE("auth_user_id")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."task_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"task_key" text NOT NULL,
	"summary" text NOT NULL,
	"evidence_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"verifier_student_id" uuid,
	"day" integer NOT NULL,
	"week" integer NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewer_id" uuid,
	"feedback" text
);
--> statement-breakpoint
CREATE TABLE "odyssey"."teacher_flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"student_id" uuid,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"source_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "teacher_flags_source_key_unique" UNIQUE("source_key")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."teachers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"account_status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."transactions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"student_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"cash_delta" integer DEFAULT 0 NOT NULL,
	"savings_delta" integer DEFAULT 0 NOT NULL,
	"cash_after" integer NOT NULL,
	"savings_after" integer NOT NULL,
	"memo" text DEFAULT '' NOT NULL,
	"idempotency_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."weekly_reflections" (
	"student_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_reflections_student_id_week_pk" PRIMARY KEY("student_id","week")
);
--> statement-breakpoint
CREATE TABLE "odyssey"."weekly_settlements" (
	"class_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"settled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_by" uuid,
	CONSTRAINT "weekly_settlements_class_id_week_pk" PRIMARY KEY("class_id","week")
);
--> statement-breakpoint
ALTER TABLE "odyssey"."basic_job_tasks" ADD CONSTRAINT "basic_job_tasks_job_code_jobs_code_fk" FOREIGN KEY ("job_code") REFERENCES "odyssey"."jobs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."class_job_salaries" ADD CONSTRAINT "class_job_salaries_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."class_job_salaries" ADD CONSTRAINT "class_job_salaries_job_code_jobs_code_fk" FOREIGN KEY ("job_code") REFERENCES "odyssey"."jobs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."community_goals" ADD CONSTRAINT "community_goals_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."competency_events" ADD CONSTRAINT "competency_events_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."donations" ADD CONSTRAINT "donations_goal_id_community_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "odyssey"."community_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."donations" ADD CONSTRAINT "donations_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."feature_unlocks" ADD CONSTRAINT "feature_unlocks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."jobs" ADD CONSTRAINT "jobs_world_key_job_worlds_key_fk" FOREIGN KEY ("world_key") REFERENCES "odyssey"."job_worlds"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."posting_applications" ADD CONSTRAINT "posting_applications_posting_id_postings_id_fk" FOREIGN KEY ("posting_id") REFERENCES "odyssey"."postings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."posting_applications" ADD CONSTRAINT "posting_applications_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."posting_templates" ADD CONSTRAINT "posting_templates_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."posting_templates" ADD CONSTRAINT "posting_templates_world_key_job_worlds_key_fk" FOREIGN KEY ("world_key") REFERENCES "odyssey"."job_worlds"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."postings" ADD CONSTRAINT "postings_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."postings" ADD CONSTRAINT "postings_world_key_job_worlds_key_fk" FOREIGN KEY ("world_key") REFERENCES "odyssey"."job_worlds"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."seat_requests" ADD CONSTRAINT "seat_requests_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."seat_requests" ADD CONSTRAINT "seat_requests_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."seat_requests" ADD CONSTRAINT "seat_requests_seat_id_seats_id_fk" FOREIGN KEY ("seat_id") REFERENCES "odyssey"."seats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."seats" ADD CONSTRAINT "seats_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."seats" ADD CONSTRAINT "seats_occupant_id_students_id_fk" FOREIGN KEY ("occupant_id") REFERENCES "odyssey"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."student_badges" ADD CONSTRAINT "student_badges_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."student_progress" ADD CONSTRAINT "student_progress_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."student_room" ADD CONSTRAINT "student_room_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."students" ADD CONSTRAINT "students_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."students" ADD CONSTRAINT "students_job_code_jobs_code_fk" FOREIGN KEY ("job_code") REFERENCES "odyssey"."jobs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."task_submissions" ADD CONSTRAINT "task_submissions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."task_submissions" ADD CONSTRAINT "task_submissions_task_key_basic_job_tasks_key_fk" FOREIGN KEY ("task_key") REFERENCES "odyssey"."basic_job_tasks"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."task_submissions" ADD CONSTRAINT "task_submissions_verifier_student_id_students_id_fk" FOREIGN KEY ("verifier_student_id") REFERENCES "odyssey"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."teacher_flags" ADD CONSTRAINT "teacher_flags_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."teacher_flags" ADD CONSTRAINT "teacher_flags_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."teachers" ADD CONSTRAINT "teachers_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."transactions" ADD CONSTRAINT "transactions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."weekly_reflections" ADD CONSTRAINT "weekly_reflections_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."weekly_settlements" ADD CONSTRAINT "weekly_settlements_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "community_goals_class_idx" ON "odyssey"."community_goals" USING btree ("class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "community_goals_one_active_idx" ON "odyssey"."community_goals" USING btree ("class_id") WHERE status = 'active';--> statement-breakpoint
CREATE INDEX "competency_events_student_idx" ON "odyssey"."competency_events" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "donations_goal_student_idx" ON "odyssey"."donations" USING btree ("goal_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "feature_unlocks_student_feature_idx" ON "odyssey"."feature_unlocks" USING btree ("student_id","feature_key");--> statement-breakpoint
CREATE UNIQUE INDEX "posting_applications_posting_student_idx" ON "odyssey"."posting_applications" USING btree ("posting_id","student_id");--> statement-breakpoint
CREATE INDEX "posting_applications_student_idx" ON "odyssey"."posting_applications" USING btree ("student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "posting_templates_class_title_idx" ON "odyssey"."posting_templates" USING btree ("class_id","title");--> statement-breakpoint
CREATE INDEX "postings_class_idx" ON "odyssey"."postings" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "seat_requests_class_status_idx" ON "odyssey"."seat_requests" USING btree ("class_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "seats_class_label_idx" ON "odyssey"."seats" USING btree ("class_id","label");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "odyssey"."sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "students_class_number_idx" ON "odyssey"."students" USING btree ("class_id","student_number");--> statement-breakpoint
CREATE INDEX "students_class_name_idx" ON "odyssey"."students" USING btree ("class_id","display_name");--> statement-breakpoint
CREATE INDEX "task_submissions_student_idx" ON "odyssey"."task_submissions" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "task_submissions_status_idx" ON "odyssey"."task_submissions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "task_submissions_verifier_idx" ON "odyssey"."task_submissions" USING btree ("verifier_student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "teachers_class_name_idx" ON "odyssey"."teachers" USING btree ("class_id","display_name");--> statement-breakpoint
CREATE INDEX "transactions_student_idx" ON "odyssey"."transactions" USING btree ("student_id");--> statement-breakpoint
-- 공개 키(Supabase anon/publishable)로는 어떤 표도 읽거나 쓸 수 없게 한다. 서버는 표 소유자로 접속하므로 영향이 없다.
ALTER TABLE "odyssey"."basic_job_tasks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."class_job_salaries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."classrooms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."community_goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."competency_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."donations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."feature_unlocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."job_worlds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."posting_applications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."posting_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."postings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."seat_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."seats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."student_badges" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."student_progress" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."student_room" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."students" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."task_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."teacher_flags" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."teachers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."weekly_reflections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."weekly_settlements" ENABLE ROW LEVEL SECURITY;
