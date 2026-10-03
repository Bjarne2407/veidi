import { describe, expect, it } from "vitest";

import { type CardState, type ProgressState, progressStateSchema } from "@/contracts/progress";

const at = 1_790_000_000_000;

const newTilesCard: CardState = {
  state: "learning",
  step: 0,
  stabilityDays: null,
  difficulty: null,
  dueAtMs: at,
  lastReviewAtMs: null,
  reps: 0,
  lapses: 0,
  introducedAtMs: at,
  inputMode: "tiles",
  tileCorrect: 0,
  typedWrongStreak: 0,
  hasFallenBack: false,
  lastWrongAnswers: [],
};

const fallenBackCard: CardState = {
  state: "relearning",
  step: 0,
  stabilityDays: 1.8,
  difficulty: 6.4,
  dueAtMs: at + 600_000,
  lastReviewAtMs: at,
  reps: 9,
  lapses: 2,
  introducedAtMs: at - 20 * 86_400_000,
  inputMode: "tiles",
  tileCorrect: 0,
  typedWrongStreak: 0,
  hasFallenBack: true,
  lastWrongAnswers: ["Ma olen Saksamaast", "Ma olen Saksamaal"],
};

const state: ProgressState = {
  cards: { "d01-02": newTilesCard, "u01-6-05": fallenBackCard },
  tags: { "g:olema": { accuracy: 0.72, count: 14 }, "m:produce": { accuracy: 0.8, count: 9 } },
  days: { "2026-09-30": { practiceMs: 612_000, reviews: 31, correct: 26, fresh: 8 } },
  speedMsPerChar: [310, 280.5],
  recentAnswerMs: [4200, 6100],
  lessons: { "u01-1": "2026-09-30" },
  dialogues: { "u01-dialogue": { day: "2026-09-30", score: 3, of: 3 } },
  tests: { "1": { lastDay: "2026-09-30", passed: true } },
};

const roundTrip = (value: unknown) => progressStateSchema.parse(JSON.parse(JSON.stringify(value)));

describe("progress state schema", () => {
  it("round-trips a state with a new and a fallen-back card through JSON", () => {
    expect(roundTrip(state)).toEqual(state);
  });

  it("rejects a test entry keyed by anything but a unit number", () => {
    const entry = { lastDay: "2026-09-30", passed: false };
    for (const key of ["0", "u01", "01", "1.5"]) {
      expect(() => roundTrip({ ...state, tests: { [key]: entry } })).toThrow();
    }
  });

  it("rejects a card without the tiles fields", () => {
    const { inputMode: _inputMode, ...card } = newTilesCard;
    expect(() => roundTrip({ ...state, cards: { "d01-02": card } })).toThrow();
  });

  it("rejects a day key that is not YYYY-MM-DD", () => {
    expect(() => roundTrip({ ...state, lessons: { "u01-1": "30.09.2026" } })).toThrow();
  });

  it("rejects more than three remembered wrong answers", () => {
    const card = { ...fallenBackCard, lastWrongAnswers: ["a", "b", "c", "d"] };
    expect(() => roundTrip({ ...state, cards: { "u01-6-05": card } })).toThrow();
  });

  it("rejects difficulty outside FSRS's 1 to 10", () => {
    const card = { ...fallenBackCard, difficulty: 11 };
    expect(() => roundTrip({ ...state, cards: { "u01-6-05": card } })).toThrow();
  });
});
