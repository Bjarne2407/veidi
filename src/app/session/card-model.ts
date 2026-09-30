import type { AnswerResult } from "@/components/exercise/answer-result-sheet";
import type { Content, Item } from "@/contracts/content";
import type { AnswerMode, AnswerResult as Graded } from "@/contracts/events";
import { norm } from "@/domain/grading";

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

/**
 * The words of the sentence in a fixed scrambled order (seeded by the item id: no randomness in
 * render). Never left in the right order unless every word is the same.
 */
export function tileWords(item: Item): string[] {
  const words = item.et.split(/\s+/);
  const order = words.map((word, i) => ({ word, key: hash(`${item.id}:${String(i)}`) }));
  order.sort((a, b) => a.key - b.key);
  const scrambled = order.map((o) => o.word);
  const inOrder = scrambled.every((word, i) => word === words[i]);
  return inOrder && words.length > 1 ? [...words.slice(1), words[0] ?? ""] : scrambled;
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
