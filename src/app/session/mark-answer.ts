export interface Segment {
  text: string;
  wrong?: true;
}

const isLetter = (char: string) => /[\p{L}\p{N}]/u.test(char);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Edit-distance table between the typed text (rows) and the target (columns).
function distances(typed: string, target: string): number[][] {
  const table = [Array.from({ length: target.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= typed.length; i++) {
    const above = table[i - 1] ?? [];
    const row = [i];
    for (let j = 1; j <= target.length; j++) {
      const swap = same(typed.charAt(i - 1), target.charAt(j - 1)) ? 0 : 1;
      row.push(Math.min((above[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (above[j - 1] ?? 0) + swap));
    }
    table.push(row);
  }
  return table;
}

// Which characters of `target` the typed text got wrong or left out, by a cheapest edit path.
// Punctuation is never marked: grading ignores it, so a mark there would only confuse.
function wrongFlags(typed: string, target: string): boolean[] {
  const table = distances(typed, target);
  const at = (i: number, j: number) => table[i]?.[j] ?? 0;
  const flags = target.split("").map(() => false);
  let i = typed.length;
  let j = target.length;
  while (j > 0) {
    const miss = same(typed.charAt(i - 1), target.charAt(j - 1)) ? 0 : 1;
    if (i > 0 && at(i, j) === at(i - 1, j - 1) + miss) {
      flags[j - 1] = miss === 1;
      i--;
      j--;
    } else if (i > 0 && at(i, j) === at(i - 1, j) + 1) {
      i--;
    } else {
      flags[j - 1] = true;
      j--;
    }
  }
  return flags.map((wrong, k) => wrong && isLetter(target.charAt(k)));
}

/** `target` split into runs, the ones the typed text got wrong marked. */
export function markAnswer(typed: string, target: string): Segment[] {
  const flags = wrongFlags(typed, target);
  const out: Segment[] = [];
  for (const [k, char] of target.split("").entries()) {
    const wrong = flags[k] === true;
    const last = out.at(-1);
    if (last && (last.wrong === true) === wrong) last.text += char;
    else out.push(wrong ? { text: char, wrong: true } : { text: char });
  }
  return out;
}
