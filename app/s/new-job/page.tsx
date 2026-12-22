// 5주차 이벤트: 새 직업 찾기. 월요일에 열리고, 그 주 동안 한 사람이 한 번 직업을 바꿀 수 있다.
import Link from "next/link";
import { studentGate } from "@/lib/server/session.ts";
import { jobChangeState, jobChoices } from "@/lib/server/services/student.ts";
import { JOB_CHANGE_WEEK, josa } from "@/lib/odyssey/config.ts";
import { JobChooser } from "../../welcome/job-chooser.tsx";

export default async function NewJobPage() {
  const { db, student, voyage, progress } = await studentGate();
  const state = await jobChangeState(db, student.id, voyage);
  if (state !== "open") return (
    <section className="card locked-page">
      <span className="lock-icon" aria-hidden="true">{state === "done" ? "🌅" : "🗓️"}</span>
      <h1 style={{ fontSize: 22 }}>{state === "done" ? `지금 내 직업은 ${josa(student.jobTitle ?? "탐험대원", "이에요", "예요")}` : `새 직업 찾기는 ${JOB_CHANGE_WEEK}주차 월요일에 열려요`}</h1>
      <p className="muted">{state === "done" ? "직업은 한 번만 바꿀 수 있어요. 새 일에서도 멋진 경험을 쌓아 보세요." : "그 주 동안 한 번, 새로운 직업으로 바꿀 수 있어요."}</p>
      <Link className="btn" href="/s">오늘의 항해로 돌아가기</Link>
    </section>
  );
  const choices = await jobChoices(db, student.classId);
  return (
    <section className="card stack">
      <div>
        <span className="eyebrow">🌅 {JOB_CHANGE_WEEK}주차 이벤트</span>
        <h2 className="page-lead">새 직업을 찾아 떠나 볼까요?</h2>
        <p className="muted">지금까지 {josa(student.jobTitle ?? "탐험대원", "으로", "로")} 일하며 업무를 {progress.basicTasksConfirmed}번 확인받았어요. 내가 잘한 일, 더 해 보고 싶은 일을 떠올리며 골라 보세요.</p>
      </div>
      <p className="notice notice--info">이번 주에 한 번만 바꿀 수 있어요. 레벨, 꿈, 배지, 지금까지의 기록은 그대로 남고, 이번 주 주급은 새 직업의 주급으로 받아요.</p>
      <JobChooser choices={choices} current={student.jobCode} />
    </section>
  );
}
