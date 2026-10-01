import type { AnswerResult } from "@/components/exercise/answer-result-sheet";
import type { Content, Item } from "@/contracts/content";
import type { AnswerMode, AnswerResult as Graded } from "@/contracts/events";
import { grade, norm } from "@/domain/grading";

import { CONTENT } from "../_learner/content";
import { markAnswer, type Segment } from "./mark-answer";

/** Every item by id, for the card on screen. */
export function itemsById(content: Content): Map<string, Item> {
  const items = new Map<string, Item>();
  for (const unit of content.units) {
    for (const lesson of unit.lessons) for (const item of lesson.items) items.set(item.id, item);
  }
  return items;
}

// A small string hash, so the same item always shows its tiles in the same order.
function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

// The answer's words in a fixed scrambled order, never left in the right order unless every word
// is the same.
function scramble(item: Item, words: string[]): string[] {
  const order = words.map((word, i) => ({ word, key: hash(`${item.id}:${String(i)}`) }));
  order.sort((a, b) => a.key - b.key);
  const scrambled = order.map((o) => o.word);
  const inOrder = scrambled.every((word, i) => word === words[i]);
  return inOrder && words.length > 1 ? [...words.slice(1), words[0] ?? ""] : scrambled;
}

// P15: a one-word answer gets 3 wrong tiles, a longer one 2 or 3.
function distractorCount(item: Item, words: string[]): number {
  return words.length === 1 ? 3 : 2 + (hash(`${item.id}:count`) % 2);
}

// Whether the wrong tile could be built into an answer that is not graded wrong: in place of any
// answer word, or added anywhere. Tiles get the typo slack, so "oled" for "olen" would pass.
function alsoFits(candidate: string, item: Item, words: string[]): boolean {
  const builds = [
    ...words.map((_, i) => [...words.slice(0, i), candidate, ...words.slice(i + 1)]),
    ...Array.from({ length: words.length + 1 }, (_, i) => [
      ...words.slice(0, i),
      candidate,
      ...words.slice(i),
    ]),
  ];
  return builds.some((built) => grade(built.join(" "), item, "tiles") !== "wrong");
}

// Words from the lesson's other live phrases, as written there, that do not also fit the answer
// (P15). Compared case- and punctuation-insensitively; no two that normalise to the same word.
function distractors(item: Item, words: string[], content: Content): string[] {
  const lesson = content.units
    .flatMap((unit) => unit.lessons)
    .find((l) => l.items.some((i) => i.id === item.id));
  const taken = new Set(words.map(norm));
  const pool: { word: string; key: number }[] = [];
  for (const other of lesson?.items ?? []) {
    if (other.id === item.id || other.removed) continue;
    for (const word of other.et.split(/\s+/)) {
      const key = norm(word);
      if (key === "" || taken.has(key)) continue;
      taken.add(key);
      pool.push({ word, key: hash(`${item.id}:pick:${key}`) });
    }
  }
  pool.sort((a, b) => a.key - b.key);
  const count = distractorCount(item, words);
  const picked: string[] = [];
  for (const { word } of pool) {
    if (picked.length === count) break;
    if (!alsoFits(word, item, words)) picked.push(word);
  }
  return picked;
}

/**
 * The bank: the answer's words in a fixed scrambled order plus 2–3 wrong tiles from the same
 * lesson (P15), all seeded by the item id, so no randomness in render. Distractors are slotted in
 * between, which leaves the answer's own words out of order. Fewer distractors if the lesson has
 * too few usable words.
 */
export function tileWords(item: Item, content: Content = CONTENT): string[] {
  const words = item.et.split(/\s+/);
  const bank = scramble(item, words);
  distractors(item, words, content).forEach((word, i) => {
    bank.splice(hash(`${item.id}:slot:${String(i)}`) % (bank.length + 1), 0, word);
  });
  return bank;
}

export interface ClozeParts {
  before: string;
  /** The gap word as written in the sentence, without its trailing punctuation. */
  gap: string;
  trailing: string;
  after: string;
}

/** The sentence around the gap word. Trailing punctuation of the gap word is set aside. */
export function splitCloze(item: Item): ClozeParts {
  const words = item.et.split(/\s+/);
  const index = words.findIndex((w) => norm(w) === norm(item.cloze ?? ""));
  const token = words[index] ?? "";
  const gap = token.replace(/[.,!?;:"”“»)]+$/, "");
  return {
    before: words.slice(0, Math.max(index, 0)).join(" "),
    gap,
    trailing: token.slice(gap.length),
    after: words.slice(index + 1).join(" "),
  };
}

const SHEET_STATE = { ok: "correct", almost: "almost", wrong: "wrong" } as const;

// The whole sentence with the wrong letters of the typed gap word marked.
function markedCloze(item: Item, typed: string): Segment[] {
  const { before, gap, trailing, after } = splitCloze(item);
  const head: Segment[] = before ? [{ text: `${before} ` }] : [];
  const tail: Segment[] =
    trailing || after ? [{ text: trailing + (after ? ` ${after}` : "") }] : [];
  return [...head, ...markAnswer(typed, gap), ...tail];
}

/** What the answer sheet shows for a graded answer to a typed card (produce, cloze, dictate). */
export function sheetResult(
  graded: Graded,
  item: Item,
  mode: AnswerMode,
  typed: string,
): AnswerResult {
  const result: AnswerResult = { state: SHEET_STATE[graded], answer: item.et };
  if (mode !== "produce") result.translation = item.en;
  if (graded === "almost") {
    result.marked = mode === "cloze" ? markedCloze(item, typed) : markAnswer(typed, item.et);
  }
  return result;
}
