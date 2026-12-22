CREATE TABLE "odyssey"."game_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"picked_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "odyssey"."game_links" ADD CONSTRAINT "game_links_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_links_class_idx" ON "odyssey"."game_links" USING btree ("class_id");--> statement-breakpoint
ALTER TABLE "odyssey"."game_links" ENABLE ROW LEVEL SECURITY;