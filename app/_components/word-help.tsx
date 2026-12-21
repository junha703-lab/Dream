// 경제 낱말이 낯선 학생을 위한 짧은 풀이. 눌러서 펼친다.
import { Icon } from "./icon.tsx";
const WORDS: Record<string, { icon: string; word: string; mean: string }> = {
  ggum: { icon: "🪙", word: "꿈", mean: "우리 반에서 쓰는 돈의 단위예요. 일을 하면 벌고, 저축하거나 자리값을 낼 때 써요." },
  salary: { icon: "💼", word: "주급", mean: "일주일 동안 맡은 일을 한 대가로 그 주 마지막 등교일(보통 금요일, 금요일이 쉬는 날이면 목요일)에 받는 돈이에요. 1주차는 일을 배우는 인턴 주간이라 주급이 없어요." },
  reward: { icon: "🎁", word: "보수", mean: "공고에 지원해서 일을 끝내면 받는 돈이에요." },
  saving: { icon: "🐷", word: "저축", mean: "지금 쓰지 않고 은행에 맡겨 두는 돈이에요. 필요할 때 다시 찾을 수 있어요." },
  interest: { icon: "📈", word: "이자", mean: "저축한 돈에 은행이 고맙다고 조금 더 얹어 주는 돈이에요. 오래 모을수록 늘어나요." },
  rent: { icon: "🏛️", word: "주거비(세금)", mean: "자리가 있는 사람 모두가 매주 주급날 똑같이 내는 세금이에요. 어느 자리에 앉든 같아요. 모인 세금은 우리 반 모두를 위해 쓰여요." },
  seat_fee: { icon: "🎟️", word: "자리 선점비", mean: "원하는 자리를 먼저 차지하려고 한 번 내는 돈이에요. 비싸서 꼭 앉고 싶은 자리인지 잘 생각하고 써야 해요." },
  donation: { icon: "🤝", word: "기부", mean: "우리 반 모두를 위해 내 돈을 보태는 일이에요." },
};
export type WordKey = keyof typeof WORDS;

export function WordHelp({ words }: { words: WordKey[] }) {
  return (
    <details className="word-help">
      <summary><Icon name="bulb" size={18} /> 낱말 도움말 <small>{words.map((w) => WORDS[w].word).join(" · ")}</small></summary>
      <dl>
        {words.map((w) => (
          <div key={w}><dt>{WORDS[w].word}</dt><dd>{WORDS[w].mean}</dd></div>
        ))}
      </dl>
    </details>
  );
}
