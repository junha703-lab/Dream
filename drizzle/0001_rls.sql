-- 공개 키(Supabase anon/publishable)로는 어떤 테이블도 읽거나 쓸 수 없게 한다. 서버는 테이블 소유자로 접속하므로 영향이 없다.
ALTER TABLE "classrooms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "teachers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "students" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "student_progress" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "feature_unlocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "job_worlds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "basic_job_tasks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "task_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "competency_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "weekly_settlements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "teacher_flags" ENABLE ROW LEVEL SECURITY;
