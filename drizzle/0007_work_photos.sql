CREATE TABLE "odyssey"."work_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"submission_id" uuid,
	"application_id" uuid,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_photos_submission_id_unique" UNIQUE("submission_id"),
	CONSTRAINT "work_photos_application_id_unique" UNIQUE("application_id")
);
--> statement-breakpoint
ALTER TABLE "odyssey"."work_photos" ADD CONSTRAINT "work_photos_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."work_photos" ADD CONSTRAINT "work_photos_submission_id_task_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "odyssey"."task_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."work_photos" ADD CONSTRAINT "work_photos_application_id_posting_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "odyssey"."posting_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_photos_student_idx" ON "odyssey"."work_photos" USING btree ("student_id");--> statement-breakpoint
ALTER TABLE "odyssey"."work_photos" ENABLE ROW LEVEL SECURITY;