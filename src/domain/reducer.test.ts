import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent } from "@/contracts/events";
import { type CardState, progressStateSchema } from "@/contracts/progress";
import {
  AT,
  CONTENT,
  deepFreeze,
  LATER,
  lessonEvent,
  nextId,
} from "@/domain/__fixtures__/reducer-content";
import { apply, emptyState } from "@/domain/reducer";

describe("emptyState", () => {
  it("has no cards, tags, days, lessons, dialogues, tests or speed samples", () => {
    expect(emptyState()).toEqual({
      cards: {},
      tags: {},
      days: {},
      speedMsPerChar: [],
      recentAnswerMs: [],
      lessons: {},
      dialogues: {},
      tests: {},
    });
  });

  it("is a valid progress state", () => {
    expect(() => progressStateSchema.parse(emptyState())).not.toThrow();
  });

  it("returns a fresh object each time", () => {
    expect(emptyState()).not.toBe(emptyState());
    expect(emptyState().cards).not.toBe(emptyState().cards);
  });
});

describe("apply for lesson events", () => {
  it("introduces each item as a new card, due at the event time", () => {
    const state = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const expected: CardState = {
      state: "learning",
      step: 0,
      stabilityDays: null,
      difficulty: null,
      dueAtMs: AT,
      lastReviewAtMs: null,
      reps: 0,
      lapses: 0,
      introducedAtMs: AT,
      inputMode: "tiles",
      tileCorrect: 0,
      typedWrongStreak: 0,
      hasFallenBack: false,
      lastWrongAnswers: [],
    };
    expect(state.cards).toEqual({ "u01-tere": expected, "u01-aitah": expected });
    expect(() => progressStateSchema.parse(state)).not.toThrow();
  });

  it("does not introduce removed items", () => {
    const state = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    expect(state.cards).not.toHaveProperty("u01-old");
  });

  it("leaves a card that already exists untouched", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const existing: CardState = { ...first.cards["u01-tere"]!, reps: 3 };
    const reviewed = { ...first, cards: { ...first.cards, "u01-tere": existing } };
    const again = apply(reviewed, lessonEvent("u01-1", LATER), CONTENT);
    expect(again.cards["u01-tere"]).toBe(existing);
    expect(again.cards["u01-aitah"]).toBe(first.cards["u01-aitah"]);
  });

  it("marks the lesson with the day key at the event's own offset", () => {
    const east = apply(emptyState(), lessonEvent("u01-1", AT, 180), CONTENT);
    const west = apply(emptyState(), lessonEvent("u01-1", AT, -300), CONTENT);
    expect(east.lessons).toEqual({ "u01-1": "2026-09-30" });
    expect(west.lessons).toEqual({ "u01-1": "2026-09-29" });
  });

  it("counts a lesson before 4 am local time towards the previous day", () => {
    // 03:59 and 04:00 in Tallinn (+180).
    const before = apply(emptyState(), lessonEvent("u01-1", Date.UTC(2026, 8, 30, 0, 59)), CONTENT);
    const after = apply(emptyState(), lessonEvent("u01-1", Date.UTC(2026, 8, 30, 1, 0)), CONTENT);
    expect(before.lessons["u01-1"]).toBe("2026-09-29");
    expect(after.lessons["u01-1"]).toBe("2026-09-30");
  });

  it("keeps the first day when the lesson is introduced again", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const again = apply(first, lessonEvent("u01-1", AT + 86_400_000), CONTENT);
    expect(again.lessons["u01-1"]).toBe("2026-09-30");
  });

  it("adds the lesson's non-removed items to the day's fresh count", () => {
    const state = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    expect(state.days).toEqual({
      "2026-09-30": { practiceMs: 0, reviews: 0, correct: 0, fresh: 2 },
    });
  });

  it("does not count items as fresh again when a lesson is introduced again the same day", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const again = apply(first, lessonEvent("u01-1", LATER), CONTENT);
    expect(again.days["2026-09-30"]?.fresh).toBe(2);
  });

  it("adds no day entry when a lesson is introduced again the next day", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const again = apply(first, lessonEvent("u01-1", AT + 86_400_000), CONTENT);
    expect(again.days).toEqual({
      "2026-09-30": { practiceMs: 0, reviews: 0, correct: 0, fresh: 2 },
    });
  });

  it("still counts a second lesson's own items after the first is introduced again", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const again = apply(first, lessonEvent("u01-1", LATER), CONTENT);
    const second = apply(again, lessonEvent("u02-1", LATER + 1), CONTENT);
    expect(second.days["2026-09-30"]?.fresh).toBe(3);
  });

  it("adds a second lesson's cards and fresh count to the same day", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const second = apply(first, lessonEvent("u02-1", LATER), CONTENT);
    expect(second.cards["u02-kohv"]?.introducedAtMs).toBe(LATER);
    expect(second.lessons).toEqual({ "u01-1": "2026-09-30", "u02-1": "2026-09-30" });
    expect(second.days["2026-09-30"]?.fresh).toBe(3);
  });

  it("ignores a lesson id that is not in the content", () => {
    const state = emptyState();
    expect(apply(state, lessonEvent("u99-1"), CONTENT)).toBe(state);
  });

  it("does not mutate the input state", () => {
    const before = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const snapshot = structuredClone(before);
    deepFreeze(before);
    apply(before, lessonEvent("u02-1", LATER), CONTENT);
    apply(before, lessonEvent("u01-1", LATER), CONTENT);
    expect(before).toEqual(snapshot);
  });
});

function event(kind: string, ref: string, data: object, at = AT, offsetMin = 180): ProgressEvent {
  return eventSchema.parse({ id: nextId(), at, offsetMin, kind, ref, data });
}
const sound = (isCorrect: boolean) => event("sound", "s:length", { isCorrect });
const dialogue = (ref: string, score: number, at = AT, offsetMin = 180) =>
  event("dialogue", ref, { score, of: 4 }, at, offsetMin);
const time = (ms: number, at = AT, offsetMin = 180) =>
  event("time", "session", { ms }, at, offsetMin);

describe("apply for sound events", () => {
  it("starts the sound tag at the first pick's score", () => {
    expect(apply(emptyState(), sound(true), CONTENT).tags).toEqual({
      "s:length": { accuracy: 1, count: 1 },
    });
    expect(apply(emptyState(), sound(false), CONTENT).tags).toEqual({
      "s:length": { accuracy: 0, count: 1 },
    });
  });

  it("folds later picks into the tag with the answer EMA", () => {
    const afterWrong = apply(apply(emptyState(), sound(true), CONTENT), sound(false), CONTENT);
    expect(afterWrong.tags["s:length"]?.accuracy).toBeCloseTo(0.85);
    expect(afterWrong.tags["s:length"]?.count).toBe(2);
    const afterRight = apply(apply(emptyState(), sound(false), CONTENT), sound(true), CONTENT);
    expect(afterRight.tags["s:length"]?.accuracy).toBeCloseTo(0.15);
  });

  it("leaves cards, days and the other tags alone", () => {
    const before = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const withTag = { ...before, tags: { "g:test": { accuracy: 0.5, count: 3 } } };
    const after = apply(withTag, sound(true), CONTENT);
    expect(after.cards).toBe(withTag.cards);
    expect(after.days).toBe(withTag.days);
    expect(after.tags["g:test"]).toBe(withTag.tags["g:test"]);
  });
});

describe("apply for dialogue events", () => {
  it("stores the result under the event's own day", () => {
    const west = apply(emptyState(), dialogue("u01-dialogue", 3, AT, -300), CONTENT);
    expect(west.dialogues).toEqual({ "u01-dialogue": { day: "2026-09-29", score: 3, of: 4 } });
    const east = apply(emptyState(), dialogue("u01-dialogue", 3), CONTENT);
    expect(east.dialogues["u01-dialogue"]?.day).toBe("2026-09-30");
  });

  it("replaces an earlier result with a later one", () => {
    const first = apply(emptyState(), dialogue("u01-dialogue", 1), CONTENT);
    const later = apply(first, dialogue("u01-dialogue", 4, AT + 86_400_000), CONTENT);
    expect(later.dialogues).toEqual({ "u01-dialogue": { day: "2026-10-01", score: 4, of: 4 } });
  });

  it("ignores a dialogue id that is not in the content", () => {
    const state = emptyState();
    expect(apply(state, dialogue("u99-dialogue", 1), CONTENT)).toBe(state);
  });
});

describe("apply for time events", () => {
  it("adds practice time up on one day", () => {
    const once = apply(emptyState(), time(60_000), CONTENT);
    const twice = apply(once, time(30_000, LATER), CONTENT);
    expect(twice.days).toEqual({
      "2026-09-30": { practiceMs: 90_000, reviews: 0, correct: 0, fresh: 0 },
    });
  });

  it("adds to the day a lesson already started", () => {
    const lesson = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    expect(apply(lesson, time(5_000), CONTENT).days["2026-09-30"]).toEqual({
      practiceMs: 5_000,
      reviews: 0,
      correct: 0,
      fresh: 2,
    });
  });

  it("splits time across days by the event's offset and the 4 am rollover", () => {
    // 03:59 and 04:00 in Tallinn (+180); AT is the evening before at -300.
    let state = apply(emptyState(), time(1_000, Date.UTC(2026, 8, 30, 0, 59)), CONTENT);
    state = apply(state, time(2_000, Date.UTC(2026, 8, 30, 1, 0)), CONTENT);
    state = apply(state, time(4_000, AT, -300), CONTENT);
    expect(state.days["2026-09-29"]?.practiceMs).toBe(5_000);
    expect(state.days["2026-09-30"]?.practiceMs).toBe(2_000);
  });
});

describe("apply for test events", () => {
  it("records only the attempt for a gate test", () => {
    const lesson = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const test = event("test", "unit", {
      unit: 1,
      mode: "gate",
      asked: ["u01-1-01"],
      almost: [],
      missed: [],
    });
    expect(apply(lesson, test, CONTENT)).toEqual({
      ...lesson,
      tests: { "1": { lastDay: "2026-09-30", passed: false } },
    });
  });
});

describe("apply for sound, dialogue and time events", () => {
  const events = [sound(false), dialogue("u01-dialogue", 2), time(60_000)];

  it("does not mutate the input state", () => {
    let before = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    for (const e of events) before = apply(before, e, CONTENT);
    const snapshot = structuredClone(before);
    deepFreeze(before);
    for (const e of events) apply(before, e, CONTENT);
    expect(before).toEqual(snapshot);
  });

  it("produces a valid progress state", () => {
    const state = events.reduce((s, e) => apply(s, e, CONTENT), emptyState());
    expect(() => progressStateSchema.parse(state)).not.toThrow();
  });
});
