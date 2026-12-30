import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { roster } from "@/lib/server/services/teacher.ts";
import { rentStates, type RentState } from "@/lib/server/services/bills.ts";
import { stageName } from "@/lib/odyssey/unlocks.ts";
import { ECONOMY, won } from "@/lib/odyssey/config.ts";
import { AccountTools } from "./account-tools.tsx";

function loginState(r: { status: string; securityWait: boolean; firstLogin: boolean }) {
  if (r.status === "disabled") return <span className="pill pill--coral">사용 중지</span>;
  if (r.securityWait) return <span className="pill pill--sun">보안 대기</span>;
  if (r.firstLogin) return <span className="pill pill--gray">미접속</span>;
  return <span className="pill pill--leaf">정상</span>;
}

const RENT: Record<RentState, { label: string; pill: string }> = {
  early: { label: "✓ 미리 냈어요", pill: "pill--leaf" },
  settled: { label: "✓ 정산 때 냈어요", pill: "pill--leaf" },
  unpaid: { label: "아직", pill: "pill--sun" },
  no_seat: { label: "자리 없음", pill: "pill--gray" },
};

export default async function AccountsPage() {
  const { db, teacher, voyage } = await requireTeacher();
  const rows = await roster(db, teacher.classId);
  const rent = voyage.phase === "sailing" && voyage.week >= ECONOMY.rentStartsWeek ? await rentStates(db, teacher.classId, voyage.week) : null;
  const shown = rows.filter((r) => !r.tester && r.status !== "disabled").map((r) => rent?.get(r.id));
  const early = shown.filter((s) => s === "early").length;
  const settled = shown.filter((s) => s === "settled").length;
  return (
    <>
      <AccountTools classCode={teacher.classCode} students={rows.map((r) => ({ id: r.id, name: r.name, number: r.number, firstLogin: r.firstLogin, disabled: r.status === "disabled" }))} />
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">학생 계정 관리</span><h2>우리 반 {rows.length}명</h2><p className="muted">학생이 정한 PIN은 선생님도 볼 수 없어요. 잊어버렸다면 PIN 초기화로 새 임시 PIN을 발급하세요.</p>
          {rent ? <p style={{ marginTop: 8 }}><span className="pill pill--leaf">🏛️ {voyage.week}주차 주거비 · 미리 낸 학생 {early}명{settled ? ` · 정산 때 낸 학생 ${settled}명` : ""}</span></p> : null}</div></div>
        <div className="table-wrap">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>번호·이름</th><th>기본직업</th><th>로그인 상태</th><th>첫 로그인</th><th>진행단계</th><th>현금·저축</th>{rent ? <th>{voyage.week}주차 주거비</th> : null}<th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.number}. {r.name}</strong>{r.tester ? <> <span className="pill pill--sun">🧪 테스트</span></> : null}</td>
                  <td>{r.jobTitle ?? <span className="muted">고르기 전</span>}</td>
                  <td>{loginState(r)}</td>
                  <td>{r.firstLogin ? "대기" : "완료"}</td>
                  <td>{r.stageShown}. {stageName(r.stageShown)}{r.stageOverride ? " *" : ""}</td>
                  <td className="money">{won(r.cash)} · {won(r.savings)}</td>
                  {rent ? <td><span className={`pill ${RENT[rent.get(r.id) ?? "no_seat"].pill}`}>{RENT[rent.get(r.id) ?? "no_seat"].label}</span></td> : null}
                  <td><Link className="btn btn--ghost btn--small" href={`/t/students/${r.id}`} prefetch={false}>관리</Link></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          {!rows.length ? <p className="muted">아직 학생이 없어요. 위에서 명단을 붙여 넣어 한 번에 만들 수 있어요.</p> : null}
        </div>
      </section>
    </>
  );
}
