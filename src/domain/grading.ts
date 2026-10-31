// Answer grading and the FSRS rating for an answer. Ported from the old
// model.mjs: normalising, Levenshtein distance with typo slack, cloze gaps and
// the Easy-by-speed rule are unchanged. New here: tile answers (decision P6).
// The session grades once and stores result and rating on the answer event;
// replay never grades again.
import type { Item } from "@/contracts/content";
import type { AnswerMode, AnswerResult, Rating } from "@/contracts/events";
import { RATING } from "@/contracts/events";
import type { CardState } from "@/contracts/progress";

// What an answer adds to a tag's running accuracy: a typo still counts half.
export const SCORE = { ok: 1, almost: 0.5, wrong: 0 } as const satisfies Record<
  AnswerResult,
  number
>;

// Easy needs a produce answer this much faster than the median speed, and a
// window at least this long for the median to mean something.
const EASY_SPEED_RATIO = 0.6;
const EASY_MIN_SPEEDS = 20;
const EASY_MIN_REPS = 2;
// Short answers are timed as if 4 characters long, so "ei" can't look fast.
const MIN_TIMED_CHARS = 4;

// Lowercase, punctuation to spaces, whitespace collapsed. NFC first, so a
// decomposed "õ" (o + combining tilde) equals the precomposed one.
export function norm(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?;:"'„“”«»()–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Edit distance over UTF-16 code units, like the old app. Two rows; `diag` is
// the previous row's value one column to the left.
function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let last = b.length;
  for (let i = 0; i < a.length; i++) {
    let diag = i;
    last = i + 1;
    const cur = [last];
    for (const [j, up] of prev.slice(1).entries()) {
      last = Math.min(up + 1, last + 1, diag + (a.charAt(i) === b.charAt(j) ? 0 : 1));
      cur.push(last);
      diag = up;
    }
    prev = cur;
  }
  return last;
}

// For an alternative full sentence, the word that stands where the cloze word
// stands in item.et; the whole sentence if the word counts differ.
function clozeWordIn(sentence: string, item: Item, cloze: string): string {
  const words = item.et.split(/\s+/);
  const idx = words.findIndex((w) => norm(w) === norm(cloze));
  const alt = sentence.split(/\s+/);
  const word = idx >= 0 && alt.length === words.length ? alt[idx] : undefined;
  return word ?? sentence;
}

// The accepted answers for an item in a mode: the gap word for cloze, the
// full sentence otherwise.
export function answersFor(item: Item, mode: AnswerMode): string[] {
  const alt = item.alt ?? [];
  if (mode !== "cloze") return [item.et, ...alt];
  const { cloze } = item;
  if (cloze === undefined) throw new Error(`cloze answer for item without a gap: ${item.id}`);
  return [cloze, ...alt.map((a) => clozeWordIn(a, item, cloze))];
}

// In a single-word gap one letter is often the whole point (kohv / kohvi), so
// cloze is strict below 8 letters. Strict items (ta / te, oleme / olete) get
// no slack at all.
function slackFor(target: string, item: Item, mode: AnswerMode): number {
  if (item.strict === true) return 0;
  if (mode === "cloze") return target.length >= 8 ? 1 : 0;
  if (target.length >= 12) return 2;
  return target.length >= 4 ? 1 : 0;
}

// Short and long personal pronoun forms are the same word (P20). Each long
// form maps to its short one; other case forms (mind, mul) stay as they are.
const PRONOUN: Readonly<Record<string, string>> = {
  mina: "ma",
  sina: "sa",
  tema: "ta",
  meie: "me",
  teie: "te",
  nemad: "nad",
  minu: "mu",
  sinu: "su",
};

// A normalised string with every pronoun in its short form.
function shortPronouns(s: string): string {
  return s
    .split(" ")
    .map((w) => PRONOUN[w] ?? w)
    .join(" ");
}

// The smaller of the plain distance and the distance with pronouns folded, so
// folding only ever forgives: a typo in "mina" stays one edit from "mina".
function distance(a: string, t: string): number {
  return Math.min(levenshtein(a, t), levenshtein(shortPronouns(a), shortPronouns(t)));
}

// The accented letters folded to their plain ones (P20).
const ACCENTS: Readonly<Record<string, string>> = {
  õ: "o",
  ä: "a",
  ö: "o",
  ü: "u",
  š: "s",
  ž: "z",
};

// A normalised string with pronouns short and accents folded.
function folded(s: string): string {
  return shortPronouns(s).replace(/[õäöüšž]/g, (c) => ACCENTS[c] ?? c);
}

export function grade(answer: string, item: Item, mode: AnswerMode): AnswerResult {
  const a = norm(answer);
  if (a === "") return "wrong";
  let best = Infinity;
  let target = "";
  // Slack is read from the target as written, so folding a pronoun never
  // moves a phrase across a length threshold.
  for (const t of answersFor(item, mode).map(norm)) {
    const d = distance(a, t);
    if (d < best) {
      best = d;
      target = t;
    }
  }
  if (best === 0) return "ok";
  if (best <= slackFor(target, item, mode)) return "almost";
  // A miss only in the accents is almost in every mode, but never on a strict
  // item.
  const accentOnly = answersFor(item, mode).some((t) => folded(norm(t)) === folded(a));
  return accentOnly && item.strict !== true ? "almost" : "wrong";
}

// Answer time per character, the number the speed window keeps.
export function msPerChar(ms: number, answer: string | undefined): number {
  return ms / Math.max(MIN_TIMED_CHARS, norm(answer ?? "").length);
}

// Element at floor(n/2) of a sorted copy, as in the old app (the upper middle
// for even n). NaN for an empty list, so nothing is ever faster than it.
function median(xs: readonly number[]): number {
  const sorted = [...xs].sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
}

interface RatingInput {
  result: AnswerResult;
  mode: AnswerMode;
  card: Pick<CardState, "state" | "reps" | "hasFallenBack">;
  // This answer's msPerChar().
  msPerChar: number;
  // ProgressState.speedMsPerChar before this answer.
  speedMsPerChar: readonly number[];
}

// wrong → Again, typo → Hard, right → Good, right and clearly faster than
// usual → Easy. Speed is only comparable for full-sentence production, so only
// produce earns Easy. A tile answer is assembled from given tiles, so a typo
// can't really happen there: it counts as right, Good while the card is new
// and Hard after a fallback (P6), because recognising is weaker than recall.
export function ratingFor(input: RatingInput): Rating {
  const { result, mode, card } = input;
  if (result === "wrong") return RATING.again;
  if (mode === "tiles") return card.hasFallenBack ? RATING.hard : RATING.good;
  if (result === "almost") return RATING.hard;
  const typical = median(input.speedMsPerChar);
  const fast =
    mode === "produce" &&
    card.state === "review" &&
    card.reps >= EASY_MIN_REPS &&
    input.speedMsPerChar.length >= EASY_MIN_SPEEDS &&
    input.msPerChar < EASY_SPEED_RATIO * typical;
  return fast ? RATING.easy : RATING.good;
}
