// 공고를 받을 학생 고르기. 아무도 고르지 않으면 모두에게 간다. 폼 안에 넣어 쓴다(이름: target).
export type Audience = { id: string; number: number; name: string; open: boolean }[];

export function TargetPicker({ students }: { students: Audience }) {
  if (!students.length) return null;
  return (
    <details className="target-pick">
      <summary>🎯 받을 학생 <b className="to-all">모두에게</b><b className="to-some">고른 학생에게만</b></summary>
      <div className="target-names">
        {students.map((s) => <label key={s.id}><input type="checkbox" name="target" value={s.id} /><span>{s.number}. {s.name}{s.open ? "" : " 🔒"}</span></label>)}
      </div>
      {students.some((s) => !s.open) ? <small className="muted">🔒 공고 메뉴가 아직 안 열린 학생이에요. 보내도 메뉴가 열려야 볼 수 있어요.</small> : null}
    </details>
  );
}
