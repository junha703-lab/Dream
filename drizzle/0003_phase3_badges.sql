CREATE TABLE "student_badges" (
	"student_id" uuid NOT NULL,
	"badge_key" text NOT NULL,
	"day" integer NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone,
	CONSTRAINT "student_badges_student_id_badge_key_pk" PRIMARY KEY("student_id","badge_key")
);
--> statement-breakpoint
ALTER TABLE "postings" ADD COLUMN "world_key" text;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "displayed_badge_key" text;--> statement-breakpoint
ALTER TABLE "student_badges" ADD CONSTRAINT "student_badges_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postings" ADD CONSTRAINT "postings_world_key_job_worlds_key_fk" FOREIGN KEY ("world_key") REFERENCES "public"."job_worlds"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_badges" ENABLE ROW LEVEL SECURITY;
