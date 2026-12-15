CREATE TABLE "basic_job_tasks" (
	"key" text PRIMARY KEY NOT NULL,
	"job_code" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"proof_mode" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classrooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_code" text NOT NULL,
	"name" text NOT NULL,
	"start_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classrooms_class_code_unique" UNIQUE("class_code")
);
--> statement-breakpoint
CREATE TABLE "competency_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"student_id" uuid NOT NULL,
	"competency_key" text NOT NULL,
	"points" integer NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "credentials" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"pin_hash" text NOT NULL,
	"temporary" boolean DEFAULT true NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feature_unlocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unlock_reason" text NOT NULL,
	"teacher_locked" boolean DEFAULT false NOT NULL,
	"seen_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "job_worlds" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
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
CREATE TABLE "sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_progress" (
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
CREATE TABLE "students" (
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
	"cash" integer DEFAULT 0 NOT NULL,
	"savings" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "students_auth_user_id_unique" UNIQUE("auth_user_id")
);
--> statement-breakpoint
CREATE TABLE "task_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"task_key" text NOT NULL,
	"summary" text NOT NULL,
	"evidence_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"day" integer NOT NULL,
	"week" integer NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewer_id" uuid,
	"feedback" text
);
--> statement-breakpoint
CREATE TABLE "teacher_flags" (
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
CREATE TABLE "teachers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"account_status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transactions" (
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
CREATE TABLE "weekly_settlements" (
	"class_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"settled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_by" uuid,
	CONSTRAINT "weekly_settlements_class_id_week_pk" PRIMARY KEY("class_id","week")
);
--> statement-breakpoint
ALTER TABLE "basic_job_tasks" ADD CONSTRAINT "basic_job_tasks_job_code_jobs_code_fk" FOREIGN KEY ("job_code") REFERENCES "public"."jobs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competency_events" ADD CONSTRAINT "competency_events_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_unlocks" ADD CONSTRAINT "feature_unlocks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_world_key_job_worlds_key_fk" FOREIGN KEY ("world_key") REFERENCES "public"."job_worlds"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_progress" ADD CONSTRAINT "student_progress_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_job_code_jobs_code_fk" FOREIGN KEY ("job_code") REFERENCES "public"."jobs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_submissions" ADD CONSTRAINT "task_submissions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_submissions" ADD CONSTRAINT "task_submissions_task_key_basic_job_tasks_key_fk" FOREIGN KEY ("task_key") REFERENCES "public"."basic_job_tasks"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_flags" ADD CONSTRAINT "teacher_flags_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_flags" ADD CONSTRAINT "teacher_flags_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_settlements" ADD CONSTRAINT "weekly_settlements_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "competency_events_student_idx" ON "competency_events" USING btree ("student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "feature_unlocks_student_feature_idx" ON "feature_unlocks" USING btree ("student_id","feature_key");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "students_class_number_idx" ON "students" USING btree ("class_id","student_number");--> statement-breakpoint
CREATE INDEX "students_class_name_idx" ON "students" USING btree ("class_id","display_name");--> statement-breakpoint
CREATE INDEX "task_submissions_student_idx" ON "task_submissions" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "task_submissions_status_idx" ON "task_submissions" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "teachers_class_name_idx" ON "teachers" USING btree ("class_id","display_name");--> statement-breakpoint
CREATE INDEX "transactions_student_idx" ON "transactions" USING btree ("student_id");