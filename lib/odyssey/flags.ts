// 선생님이 살펴볼 학생 상황(teacher_flags)을 종류별로 묶는 규칙. 한 줄에 섞어 쌓지 않고 주거비·주급·자리·공동체 목표로 나눈다.

export const FLAG_GROUPS = [
  { kind: "rent_shortage", icon: "🏠", title: "주거비를 못 낸 학생", short: "주거비", tone: "coral",
    hint: "걷을 때 현금이 모자라 주거비(세금)를 내지 못했어요. 저축에서 찾아 쓰거나 공고 업무로 벌도록 안내하고, 주거비 걷기에서 다시 걷어 주세요." },
  { kind: "no_task", icon: "💼", title: "주급을 못 받은 학생", short: "주급", tone: "sun",
    hint: "그 주에 확인받은 기본업무가 없어 주급이 나가지 않았어요. 이번 주에는 기본업무를 확인받도록 챙겨 주세요." },
  { kind: "no_seat", icon: "🪑", title: "자리가 없는 학생", short: "자리", tone: "sea",
    hint: "배정된 자리가 없어 주거비를 받지 않았어요. 집·자리에서 자리를 정해 주세요." },
  { kind: "goal_achieved", icon: "🎉", title: "공동체 목표 달성", short: "공동체", tone: "violet",
    hint: "우리 반이 함께 모은 목표를 이뤘어요. 함께할 활동을 준비해 주세요." },
] as const;

export type FlagRow = { id: string; kind: string; message: string; sourceKey: string | null; studentName: string | null; studentNumber: number | null; createdAt: Date };
export type FlagItem = { id: string; week: number | null; studentName: string | null; studentNumber: number | null; message: string };
export type FlagGroup = { kind: string; icon: string; title: string; short: string; tone: string; hint: string; items: FlagItem[]; weeks: { week: number | null; items: FlagItem[] }[] };

/** 기록 키(종류:주차:학생)에서 주차를 꺼낸다 */
export function flagWeek(sourceKey: string | null): number | null {
  const m = /^[a-z_]+:(\d+):/.exec(sourceKey ?? "");
  return m ? Number(m[1]) : null;
}

/** 종류별 묶음(정해진 순서) → 그 안에서 최근 주차부터, 같은 주차는 번호 순 */
export function groupFlags(rows: readonly FlagRow[]): FlagGroup[] {
  const known = new Set<string>(FLAG_GROUPS.map((g) => g.kind));
  const defs = [...FLAG_GROUPS, { kind: "other", icon: "📌", title: "그 밖의 일", short: "기타", tone: "sea", hint: "" }];
  const out: FlagGroup[] = [];
  for (const def of defs) {
    const items = rows
      .filter((r) => (def.kind === "other" ? !known.has(r.kind) : r.kind === def.kind))
      .map((r) => ({ id: r.id, week: flagWeek(r.sourceKey), studentName: r.studentName, studentNumber: r.studentNumber, message: r.message }))
      .sort((a, b) => (b.week ?? 0) - (a.week ?? 0) || (a.studentNumber ?? 0) - (b.studentNumber ?? 0));
    if (!items.length) continue;
    const weeks: FlagGroup["weeks"] = [];
    for (const item of items) {
      const last = weeks.at(-1);
      if (last && last.week === item.week) last.items.push(item);
      else weeks.push({ week: item.week, items: [item] });
    }
    out.push({ ...def, items, weeks });
  }
  return out;
}

/** "주거비 3 · 주급 10" 처럼 한 줄 요약 */
export function flagSummary(groups: readonly FlagGroup[]): string {
  return groups.map((g) => `${g.short} ${g.items.length}`).join(" · ");
}
