CREATE TABLE "class_job_salaries" (
	"class_id" uuid NOT NULL,
	"job_code" text NOT NULL,
	"salary" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_job_salaries_class_id_job_code_pk" PRIMARY KEY("class_id","job_code")
);
--> statement-breakpoint
CREATE TABLE "posting_templates" (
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
CREATE TABLE "weekly_reflections" (
	"student_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_reflections_student_id_week_pk" PRIMARY KEY("student_id","week")
);
--> statement-breakpoint
ALTER TABLE "task_submissions" ADD COLUMN "verifier_student_id" uuid;--> statement-breakpoint
ALTER TABLE "class_job_salaries" ADD CONSTRAINT "class_job_salaries_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_job_salaries" ADD CONSTRAINT "class_job_salaries_job_code_jobs_code_fk" FOREIGN KEY ("job_code") REFERENCES "public"."jobs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posting_templates" ADD CONSTRAINT "posting_templates_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posting_templates" ADD CONSTRAINT "posting_templates_world_key_job_worlds_key_fk" FOREIGN KEY ("world_key") REFERENCES "public"."job_worlds"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_reflections" ADD CONSTRAINT "weekly_reflections_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "posting_templates_class_title_idx" ON "posting_templates" USING btree ("class_id","title");--> statement-breakpoint
ALTER TABLE "task_submissions" ADD CONSTRAINT "task_submissions_verifier_student_id_students_id_fk" FOREIGN KEY ("verifier_student_id") REFERENCES "public"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_submissions_verifier_idx" ON "task_submissions" USING btree ("verifier_student_id");--> statement-breakpoint
ALTER TABLE "class_job_salaries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "weekly_reflections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "posting_templates" ENABLE ROW LEVEL SECURITY;