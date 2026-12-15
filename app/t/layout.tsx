import type { ReactNode } from "react";
import { requireTeacher } from "@/lib/server/session.ts";
import { pendingSubmissions } from "@/lib/server/services/teacher.ts";
import { pendingApplications, pendingSeatRequests } from "@/lib/server/services/life.ts";
import { voyageLabel } from "@/lib/odyssey/calendar.ts";
import { logoutAction } from "../actions.ts";
import { TeacherNav } from "../_components/teacher-nav.tsx";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const { db, teacher, voyage } = await requireTeacher();
  const [tasks, apps, seatReqs] = await Promise.all([pendingSubmissions(db, teacher.classId), pendingApplications(db, teacher.classId), pendingSeatRequests(db, teacher.classId)]);
  const pending = tasks.length + apps.length;
  return (
    <div>
      <header className="teacher-top">
        <div className="side-brand" style={{ padding: 0 }}><b>F</b><span>{teacher.className}<small className="muted" style={{ display: "block", letterSpacing: 0 }}>학급코드 {teacher.classCode} · {voyageLabel(voyage)}</small></span></div>
        <TeacherNav pending={pending} seatRequests={seatReqs.length} />
        <form action={logoutAction}><button className="btn btn--ghost btn--small">로그아웃</button></form>
      </header>
      <main className="teacher-main">{children}</main>
    </div>
  );
}
