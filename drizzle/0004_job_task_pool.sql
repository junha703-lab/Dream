CREATE TABLE "odyssey"."class_task_choices" (
	"class_id" uuid NOT NULL,
	"task_key" text NOT NULL,
	"active" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_task_choices_class_id_task_key_pk" PRIMARY KEY("class_id","task_key")
);
--> statement-breakpoint
ALTER TABLE "odyssey"."basic_job_tasks" ADD COLUMN "icon" text DEFAULT '✏️' NOT NULL;--> statement-breakpoint
ALTER TABLE "odyssey"."basic_job_tasks" ADD COLUMN "status" text DEFAULT 'use' NOT NULL;--> statement-breakpoint
ALTER TABLE "odyssey"."basic_job_tasks" ADD COLUMN "required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "odyssey"."basic_job_tasks" ADD COLUMN "weekday" smallint;--> statement-breakpoint
ALTER TABLE "odyssey"."basic_job_tasks" ADD COLUMN "pair" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "odyssey"."class_task_choices" ADD CONSTRAINT "class_task_choices_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."class_task_choices" ADD CONSTRAINT "class_task_choices_task_key_basic_job_tasks_key_fk" FOREIGN KEY ("task_key") REFERENCES "odyssey"."basic_job_tasks"("key") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "odyssey"."class_task_choices" ENABLE ROW LEVEL SECURITY;