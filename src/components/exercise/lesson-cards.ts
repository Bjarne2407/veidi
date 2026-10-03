import { phraseGroups } from "@/components/exercise/phrase-groups";
import type { Item, Lesson, SoundPair } from "@/contracts/content";

/** One screen of a new lesson: a card of a note, or the first group of phrases. */
export type LessonScreen =
  | {
      kind: "note";
      part: "grammar" | "sound";
      /** The card's HTML, a slice of the lesson's note. */
      html: string;
      /** Only on the last sound card, and only when the lesson has pairs. */
      pairs?: readonly SoundPair[];
    }
  | { kind: "phrases"; items: readonly Item[] };

const BLOCK = /<p>[\s\S]*?<\/p>|<table>[\s\S]*?<\/table>/g;

/**
 * A note's cards: one per top-level `<p>`, with a `<table>` kept on the block before it.
 * A note with anything else at the top level stays whole, so nothing is dropped.
 */
function splitNote(note: string): string[] {
  const blocks = note.match(BLOCK) ?? [];
  if (blocks.length === 0 || blocks.join("") !== note) return [note];
  const cards: string[] = [];
  for (const block of blocks) {
    const previous = cards.pop();
    if (previous === undefined) cards.push(block);
    else if (block.startsWith("<table>")) cards.push(previous + block);
    else cards.push(previous, block);
  }
  return cards;
}

/** A lesson's screens in order: grammar cards, sound cards, then the first group of phrases
 * (none when the lesson has no live items). */
export function lessonCards(lesson: Lesson): LessonScreen[] {
  const screens: LessonScreen[] = splitNote(lesson.grammar).map((html) => ({
    kind: "note",
    part: "grammar",
    html,
  }));
  const { sound } = lesson;
  if (sound) {
    const cards = splitNote(sound.note);
    const pairs = sound.pairs && sound.pairs.length > 0 ? sound.pairs : undefined;
    cards.forEach((html, i) => {
      const onLast = pairs !== undefined && i === cards.length - 1;
      screens.push(
        onLast
          ? { kind: "note", part: "sound", html, pairs }
          : { kind: "note", part: "sound", html },
      );
    });
  }
  const first = phraseGroups(lesson)[0];
  if (first) screens.push({ kind: "phrases", items: first });
  return screens;
}
