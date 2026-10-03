import { describe, expect, it } from "vitest";

import {
  type AnswerEvent,
  eventSchema,
  type ProgressEvent,
  RATING,
  type Rating,
} from "@/contracts/events";
import { type CardState, type ProgressState, progressStateSchema } from "@/contracts/progress";
import {
  AT,
  CONTENT,
  deepFreeze,
  LATER,
  lessonEvent,
  nextId,
} from "@/domain/__fixtures__/reducer-content";
import { apply, emptyState } from "@/domain/reducer";
import { review } from "@/domain/srs";

type AnswerData = AnswerEvent["data"];
const RATING_FOR = { ok: RATING.good, almost: RATING.hard, wrong: RATING.again } as const;

function answerEvent(
  data: Pick<AnswerData, "mode" | "result"> & Partial<AnswerData>,
  { ref = "u01-tere", at = LATER, offsetMin = 180, id = nextId() } = {},
): AnswerEvent {
  const fields = { rating: RATING_FOR[data.result], ms: 1200, ...data };
  return eventSchema.parse({ id, at, offsetMin, kind: "answer", ref, data: fields }) as AnswerEvent;
}

const START = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
const tere = (state: ProgressState): CardState => state.cards["u01-tere"]!;
const withTere = (fields: Partial<CardState>): ProgressState => ({
  ...START,
  cards: { ...START.cards, "u01-tere": { ...tere(START), ...fields } },
});
const fold = (state: ProgressState, events: ProgressEvent[]): ProgressState =>
  events.reduce((s, e) => apply(s, e, CONTENT), state);
const srsOf = ({ state, step, stabilityDays, difficulty, dueAtMs, lastReviewAtMs }: CardState) => ({
  state,
  step,
  stabilityDays,
  difficulty,
  dueAtMs,
  lastReviewAtMs,
});

const DAY = 86_400_000;
// A card in review, a month since its last review, due now.
const IN_REVIEW: Partial<CardState> = {
  state: "review",
  step: null,
  stabilityDays: 30,
  difficulty: 5,
  dueAtMs: AT,
  lastReviewAtMs: AT - 30 * DAY,
};
const RELEARNING: Partial<CardState> = { ...IN_REVIEW, state: "relearning", step: 0 };

describe("apply for answer events", () => {
  it("schedules with the stored rating, never grading again", () => {
    const event = answerEvent({ mode: "produce", result: "ok", rating: RATING.again });
    const expected = review(tere(START), RATING.again, LATER, 180, event.id);
    expect(srsOf(tere(apply(START, event, CONTENT)))).toEqual(expected);
  });

  it("seeds the review fuzz with the event id", () => {
    const state = withTere(IN_REVIEW);
    const [a, b] = ["a", "b"].map(() => answerEvent({ mode: "produce", result: "ok" }));
    const dueA = tere(apply(state, a!, CONTENT)).dueAtMs;
    expect(dueA).toBe(review(tere(state), RATING.good, LATER, 180, a!.id).dueAtMs);
    expect(tere(apply(state, answerEvent(a!.data, { id: a!.id }), CONTENT)).dueAtMs).toBe(dueA);
    expect(tere(apply(state, b!, CONTENT)).dueAtMs).not.toBe(dueA);
  });

  it.each<[string, Partial<CardState>, Rating, number]>([
    ["Again in review", IN_REVIEW, RATING.again, 1],
    ["Again in learning", {}, RATING.again, 0],
    ["Again in relearning", RELEARNING, RATING.again, 0],
    ["Hard in review", IN_REVIEW, RATING.hard, 0],
  ])("counts reps, and a lapse only for Again in review: %s", (_name, fields, rating, lapses) => {
    const state = withTere({ ...fields, reps: 4, lapses: 2 });
    const after = tere(
      apply(state, answerEvent({ mode: "produce", result: "wrong", rating }), CONTENT),
    );
    expect([after.reps, after.lapses]).toEqual([5, 2 + lapses]);
  });

  it("keeps the newest three wrong answers, and skips typos and missing answers", () => {
    const wrong = (answer?: string) =>
      answerEvent({ mode: "produce", result: "wrong", ...(answer !== undefined && { answer }) });
    const events = [wrong("a"), wrong("b"), wrong("c"), wrong("d"), wrong()];
    const typo = answerEvent({ mode: "produce", result: "almost", answer: "tere!" });
    expect(tere(fold(START, [...events, typo])).lastWrongAnswers).toEqual(["b", "c", "d"]);
  });

  it("folds each answer into the item's tags and the mode tag at alpha 0.15", () => {
    const first = apply(START, answerEvent({ mode: "tiles", result: "ok" }), CONTENT);
    expect(first.tags).toEqual({
      "g:test": { accuracy: 1, count: 1 },
      "m:tiles": { accuracy: 1, count: 1 },
    });
    const events = [answerEvent({ mode: "produce", result: "wrong" })];
    events.push(answerEvent({ mode: "produce", result: "almost" }));
    const state = fold(first, events);
    expect(state.tags["g:test"]?.count).toBe(3);
    expect(state.tags["g:test"]?.accuracy).toBeCloseTo(0.85 * 0.85 + 0.15 * 0.5);
    expect(state.tags["m:produce"]).toEqual({ accuracy: 0.85 * 0 + 0.15 * 0.5, count: 2 });
  });

  it("counts reviews and correct answers (typos included) on the event's own day", () => {
    const results = ["ok", "almost", "wrong"] as const;
    const east = fold(
      START,
      results.map((result) => answerEvent({ mode: "cloze", result })),
    );
    expect(east.days["2026-09-30"]).toMatchObject({ reviews: 3, correct: 2, fresh: 2 });
    const west = apply(
      START,
      answerEvent({ mode: "cloze", result: "ok" }, { offsetMin: -300 }),
      CONTENT,
    );
    expect(west.days["2026-09-29"]).toEqual({ practiceMs: 0, reviews: 1, correct: 1, fresh: 0 });
  });

  it("adds ms per character to the speed window only for correct produce answers", () => {
    const events = [
      answerEvent({ mode: "produce", result: "ok", ms: 900, answer: "Tere, tere!" }),
      answerEvent({ mode: "produce", result: "ok", ms: 1000, answer: "ei" }),
      answerEvent({ mode: "produce", result: "almost", ms: 500, answer: "tre" }),
      answerEvent({ mode: "cloze", result: "ok", ms: 500, answer: "tere" }),
      answerEvent({ mode: "tiles", result: "ok", ms: 500, answer: "tere" }),
    ];
    expect(fold(START, events).speedMsPerChar).toEqual([100, 250]);
  });

  it("keeps the newest 50 speeds and the newest 200 answer times", () => {
    const state = {
      ...START,
      speedMsPerChar: Array.from({ length: 50 }, (_, i) => i),
      recentAnswerMs: Array.from({ length: 200 }, (_, i) => i),
    };
    const event = answerEvent({ mode: "produce", result: "ok", ms: 4000, answer: "tere" });
    const after = apply(state, event, CONTENT);
    expect([
      after.speedMsPerChar.length,
      after.speedMsPerChar[0],
      after.speedMsPerChar.at(-1),
    ]).toEqual([50, 1, 1000]);
    expect([
      after.recentAnswerMs.length,
      after.recentAnswerMs[0],
      after.recentAnswerMs.at(-1),
    ]).toEqual([200, 1, 4000]);
  });

  it.each([
    ["an item never introduced", START, "u02-kohv"],
    [
      "an item missing from content",
      { ...START, cards: { ...START.cards, "u99-gone": tere(START) } },
      "u99-gone",
    ],
  ])("returns the state unchanged for %s", (_name, state, ref) => {
    expect(apply(state, answerEvent({ mode: "tiles", result: "ok" }, { ref }), CONTENT)).toBe(
      state,
    );
  });

  it("does not mutate the input state", () => {
    const before = deepFreeze(
      fold(START, [answerEvent({ mode: "tiles", result: "wrong", answer: "x" })]),
    );
    const snapshot = structuredClone(before);
    fold(before, [answerEvent({ mode: "produce", result: "ok", answer: "tere" })]);
    fold(before, [answerEvent({ mode: "tiles", result: "wrong", answer: "y" })]);
    expect(before).toEqual(snapshot);
  });

  it("walks one card through tiles, typing, fallbacks and typing again", () => {
    const walk: [AnswerData["mode"], AnswerData["result"], string][] = [
      ["tiles", "wrong", "tiles 0 0 false"],
      ["produce", "wrong", "tiles 0 0 false"], // typed answer on a tiles card
      ["tiles", "almost", "typing 0 0 false"], // one correct tile answer, a typo counts
      ["tiles", "ok", "typing 0 0 false"], // tile answer on a typing card
      ["produce", "wrong", "typing 0 1 false"],
      ["produce", "almost", "typing 0 1 false"],
      ["cloze", "ok", "typing 0 0 false"],
      ["dictate", "wrong", "typing 0 1 false"],
      ["produce", "wrong", "tiles 0 0 true"],
      ["cloze", "ok", "tiles 0 0 true"], // typed answer on a tiles card
      ["tiles", "ok", "typing 0 0 true"],
      ["produce", "wrong", "typing 0 1 true"],
      ["dictate", "wrong", "tiles 0 0 true"], // falls back a second time
      ["tiles", "almost", "typing 0 0 true"], // a typo counts as a tile correct
    ];
    let state = START;
    for (const [step, [mode, result, expected]] of walk.entries()) {
      state = apply(state, answerEvent({ mode, result }, { at: LATER + step * 60_000 }), CONTENT);
      const { inputMode, tileCorrect, typedWrongStreak, hasFallenBack } = tere(state);
      expect(`${step}: ${inputMode} ${tileCorrect} ${typedWrongStreak} ${hasFallenBack}`).toBe(
        `${step}: ${expected}`,
      );
    }
    expect(() => progressStateSchema.parse(state)).not.toThrow();
  });
});
