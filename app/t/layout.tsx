import type { ReactNode } from "react";
import { requireTeacher } from "@/lib/server/session.ts";
import { pendingSubmissions } from "@/lib/server/services/teacher.ts";
import { pendingApplications, pendingSeatRequests } from "@/lib/server/services/life.ts";
import { voyageLabel } from "@/lib/odyssey/calendar.ts";
import { logoutAction } from "../actions.ts";
import { TeacherNav } from "../_components/teacher-nav.tsx";
import { Icon } from "../_components/icon.tsx";
import { PracticeBar } from "../_components/practice-bar.tsx";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const { db, teacher, voyage } = await requireTeacher();
  const [tasks, apps, seatReqs] = await Promise.all([pendingSubmissions(db, teacher.classId), pendingApplications(db, teacher.classId), pendingSeatRequests(db, teacher.classId)]);
  const pending = tasks.length + apps.length;
  return (
    <>
    <PracticeBar voyage={voyage} />
    <div className="app-shell teacher-shell">
      <aside className="side-nav">
        <div className="side-brand"><b><Icon name="sail" size={22} stroke={2.2} /></b><span>미래탐험대<small>선생님 화면</small></span></div>
        <div className="me-card">
          <span className="me-job"><Icon name="users" size={24} /></span>
          <div><strong>{teacher.className}</strong><small>학급코드 {teacher.classCode}<br />{voyageLabel(voyage)}</small></div>
        </div>
        <TeacherNav pending={pending} seatRequests={seatReqs.length} variant="side" />
        <form action={logoutAction} className="side-foot"><button className="btn btn--ghost btn--wide"><Icon name="logout" size={18} /> 로그아웃</button></form>
      </aside>
      <div className="main-col">
        <header className="teacher-top">
          <div className="teacher-top-row">
            <div className="side-brand"><b><Icon name="sail" size={22} stroke={2.2} /></b><span>{teacher.className}<small>학급코드 {teacher.classCode} · {voyageLabel(voyage)}</small></span></div>
            <form action={logoutAction}><button className="btn btn--ghost btn--small">로그아웃</button></form>
          </div>
          <TeacherNav pending={pending} seatRequests={seatReqs.length} variant="top" />
        </header>
        <main className="teacher-main">{children}</main>
      </div>
    </div>
    </>
  );
}
