CREATE TABLE "community_goals" (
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
CREATE TABLE "donations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"goal_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_room" (
	"student_id" uuid NOT NULL,
	"slot" text NOT NULL,
	"item_key" text NOT NULL,
	"equipped_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_room_student_id_slot_pk" PRIMARY KEY("student_id","slot")
);
--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "avatar_hair" text DEFAULT 'short' NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "avatar_background" text DEFAULT 'sky' NOT NULL;--> statement-breakpoint
ALTER TABLE "community_goals" ADD CONSTRAINT "community_goals_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_goal_id_community_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."community_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_room" ADD CONSTRAINT "student_room_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "community_goals_class_idx" ON "community_goals" USING btree ("class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "community_goals_one_active_idx" ON "community_goals" USING btree ("class_id") WHERE status = 'active';--> statement-breakpoint
CREATE INDEX "donations_goal_student_idx" ON "donations" USING btree ("goal_id","student_id");--> statement-breakpoint
ALTER TABLE "student_room" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "community_goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "donations" ENABLE ROW LEVEL SECURITY;