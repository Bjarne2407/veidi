import { describe, expect, it } from "vitest";

import { eventSchema } from "@/contracts/events";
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
  it("has no cards, tags, days, lessons, dialogues or speed samples", () => {
    expect(emptyState()).toEqual({
      cards: {},
      tags: {},
      days: {},
      speedMsPerChar: [],
      recentAnswerMs: [],
      lessons: {},
      dialogues: {},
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

  it("moves the lesson day when the lesson is introduced again", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const again = apply(first, lessonEvent("u01-1", AT + 86_400_000), CONTENT);
    expect(again.lessons["u01-1"]).toBe("2026-10-01");
  });

  it("adds the lesson's non-removed items to the day's fresh count", () => {
    const state = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    expect(state.days).toEqual({
      "2026-09-30": { practiceMs: 0, reviews: 0, correct: 0, fresh: 2 },
    });
  });

  it("counts every item as fresh again when a lesson is introduced again", () => {
    const first = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
    const again = apply(first, lessonEvent("u01-1", LATER), CONTENT);
    expect(again.days["2026-09-30"]?.fresh).toBe(4);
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

describe("apply for kinds not handled yet", () => {
  const events = [
    { kind: "sound", ref: "s:length", data: { isCorrect: true } },
    { kind: "dialogue", ref: "u01-dialogue", data: { score: 1, of: 1 } },
    { kind: "time", ref: "session", data: { ms: 60_000 } },
  ].map((fields) => eventSchema.parse({ id: nextId(), at: AT, offsetMin: 180, ...fields }));

  it.each(events.map((event) => [event.kind, event] as const))(
    "returns the state unchanged for %s",
    (_kind, event) => {
      const state = apply(emptyState(), lessonEvent("u01-1"), CONTENT);
      expect(apply(state, event, CONTENT)).toBe(state);
    },
  );
});
