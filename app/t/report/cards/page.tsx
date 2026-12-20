import Link from "next/link";
import { requireTeacher } from "@/lib/server/session.ts";
import { completionCards } from "@/lib/server/services/journey.ts";
import { PROGRAM_DAYS } from "@/lib/odyssey/config.ts";
import { CompletionCard } from "../../../_components/completion-card.tsx";
import { PrintButton } from "../../../_components/print-button.tsx";

export default async function CompletionCardsPage() {
  const { db, teacher, voyage } = await requireTeacher();
  const cards = await completionCards(db, teacher.classId);
  return (
    <>
      <section className="card stack no-print">
        <Link href="/t/report" className="muted">← 진행 리포트</Link>
        <div><h1 style={{ fontSize: 22 }}>수료 카드 {cards.length}장</h1>
          <p className="muted">사용 중인 학생의 카드가 번호 순서로 나와요. 한 쪽에 두 장씩 인쇄돼요.{voyage.day < PROGRAM_DAYS ? " 항해가 끝나기 전이라 앞으로 내용이 더 채워질 수 있어요." : ""}</p></div>
        <div><PrintButton label="모두 인쇄" /></div>
      </section>
      <div className="diploma-sheet">{cards.map((card) => <CompletionCard key={card.id} card={card} />)}</div>
    </>
  );
}
