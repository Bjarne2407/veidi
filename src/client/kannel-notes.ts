// Which kannel note plays when. Pure, no Web Audio. Values are the round 6 mockup's.

/** D E F♯ A B over two octaves, D4 to A5, in Hz. */
export const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880] as const;

/** The low muted D3 played on a wrong answer. */
export const WRONG_NOTE = 146.83;

export type AnswerResult = "right" | "almost" | "wrong";

export interface Answer {
  freq: number;
  /** "wrong" is the muted thud, "right" the bright pluck. */
  kind: "right" | "wrong";
  /** Right answers in a row after this one. */
  run: number;
}

/**
 * Right and almost (a typo) climb the scale one note per answer and stay on the
 * top note, A5, once they reach it. Wrong plays D3 and resets the run.
 */
export function nextAnswer(run: number, result: AnswerResult): Answer {
  if (result === "wrong") return { freq: WRONG_NOTE, kind: "wrong", run: 0 };
  const freq = SCALE[Math.min(run, SCALE.length - 1)] ?? WRONG_NOTE;
  return { freq, kind: "right", run: run + 1 };
}

/** Scale indices of the three falling notes when the penguin drops its flower. */
export const FLOWER_DROP_INDICES = [5, 3, 1] as const;
/** Scale indices of the four-note session-end chord, rolled. */
export const CHORD_INDICES = [0, 2, 3, 5] as const;

/** A tap on the penguin plays B, D5 or E5 in turn; `count` is taps so far, from 1. */
export function tapNote(count: number): number {
  return SCALE[4 + (count % 3)] ?? SCALE[4];
}
