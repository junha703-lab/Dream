import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { roster } from "@/lib/server/services/teacher.ts";
import { stageName } from "@/lib/odyssey/unlocks.ts";
import { won } from "@/lib/odyssey/config.ts";
import { AccountTools } from "./account-tools.tsx";

function loginState(r: { status: string; securityWait: boolean; firstLogin: boolean }) {
  if (r.status === "disabled") return <span className="pill pill--coral">사용 중지</span>;
  if (r.securityWait) return <span className="pill pill--sun">보안 대기</span>;
  if (r.firstLogin) return <span className="pill pill--gray">미접속</span>;
  return <span className="pill pill--leaf">정상</span>;
}

export default async function AccountsPage() {
  const { db, teacher } = await requireTeacher();
  const rows = await roster(db, teacher.classId);
  return (
    <>
      <AccountTools classCode={teacher.classCode} students={rows.map((r) => ({ id: r.id, name: r.name, number: r.number, firstLogin: r.firstLogin, disabled: r.status === "disabled" }))} />
      <section className="card">
        <div className="card-title"><div><span className="eyebrow">학생 계정 관리</span><h2>우리 반 {rows.length}명</h2><p className="muted">학생이 정한 PIN은 선생님도 볼 수 없어요. 잊어버렸다면 PIN 초기화로 새 임시 PIN을 발급하세요.</p></div><Link className="btn btn--ghost btn--small" href="/t/rent" prefetch={false}>🏛️ 주거비 걷기</Link></div>
        <div className="table-wrap">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>번호·이름</th><th>기본직업</th><th>로그인 상태</th><th>첫 로그인</th><th>진행단계</th><th>현금·저축</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.number}. {r.name}</strong>{r.tester ? <> <span className="pill pill--sun">🧪 테스트</span></> : null}</td>
                  <td>{r.jobTitle ?? <span className="muted">고르기 전</span>}</td>
                  <td>{loginState(r)}</td>
                  <td>{r.firstLogin ? "대기" : "완료"}</td>
                  <td>{r.stageShown}. {stageName(r.stageShown)}{r.stageOverride ? " *" : ""}</td>
                  <td className="money">{won(r.cash)} · {won(r.savings)}</td>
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
