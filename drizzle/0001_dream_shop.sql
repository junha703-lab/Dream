CREATE TABLE "odyssey"."shop_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"name" text NOT NULL,
	"icon" text DEFAULT '🍬' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" integer NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"weekly_limit" integer DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "odyssey"."shop_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"item_name" text NOT NULL,
	"item_icon" text NOT NULL,
	"price" integer NOT NULL,
	"week" integer NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "odyssey"."shop_items" ADD CONSTRAINT "shop_items_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."shop_orders" ADD CONSTRAINT "shop_orders_class_id_classrooms_id_fk" FOREIGN KEY ("class_id") REFERENCES "odyssey"."classrooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."shop_orders" ADD CONSTRAINT "shop_orders_item_id_shop_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "odyssey"."shop_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odyssey"."shop_orders" ADD CONSTRAINT "shop_orders_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "odyssey"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_items_class_idx" ON "odyssey"."shop_items" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "shop_orders_class_status_idx" ON "odyssey"."shop_orders" USING btree ("class_id","status");--> statement-breakpoint
CREATE INDEX "shop_orders_student_idx" ON "odyssey"."shop_orders" USING btree ("student_id","week");--> statement-breakpoint
ALTER TABLE "odyssey"."shop_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "odyssey"."shop_orders" ENABLE ROW LEVEL SECURITY;