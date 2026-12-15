/** "1 김민준", "1,김민준", "1\t김민준", "김민준 1" 형식의 줄을 읽는다. */
export function parseRoster(text: string): { rows: { number: number; name: string }[]; invalid: string[] } {
  const rows: { number: number; name: string }[] = []; const invalid: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    const parts = line.split(/[\s,\t.]+/).filter(Boolean);
    const numberIndex = parts.findIndex((part) => /^\d{1,3}$/.test(part));
    const name = parts.filter((_, index) => index !== numberIndex).join(" ");
    const number = numberIndex >= 0 ? Number(parts[numberIndex]) : 0;
    if (number < 1 || name.length < 2 || name.length > 20) invalid.push(line); else rows.push({ number, name });
  }
  return { rows, invalid };
}
