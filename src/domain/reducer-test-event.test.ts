import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent, RATING } from "@/contracts/events";
import { type ProgressState, progressStateSchema } from "@/contracts/progress";
import { AT, deepFreeze, nextId } from "@/domain/__fixtures__/reducer-content";
import { itemsOf, TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { apply, emptyState, replay } from "@/domain/reducer";

const DAY_MS = 86_400_000;
const CONTENT = TEST_CONTENT;
// AT is 05:30 on 2026-09-30 in Tallinn (+180); that day ends at 4 am on
// 2026-10-01 there, 01:00 UTC.
const DAY = "2026-09-30";
const NEXT_4AM = Date.UTC(2026, 9, 1, 1, 0);

const live = (unit: number) => itemsOf(unit).filter((item) => !item.removed);
const ids = (unit: number) => live(unit).map((item) => item.id);

interface Answers {
  almost?: string[];
  missed?: string[];
}

// A test of 20 items of the unit (all of them when it has fewer).
function testEvent(
  unit: number,
  mode: "gate" | "out",
  { almost = [], missed = [] }: Answers = {},
  at = AT,
  offsetMin = 180,
): ProgressEvent {
  const asked = ids(unit).slice(0, 20);
  const data = { unit, mode, asked, almost, missed };
  return eventSchema.parse({ id: nextId(), at, offsetMin, kind: "test", ref: "unit", data });
}

function event(kind: string, ref: string, data: object, at: number): ProgressEvent {
  return eventSchema.parse({ id: nextId(), at, offsetMin: 180, kind, ref, data });
}

const fold = (events: ProgressEvent[], state = emptyState()): ProgressState =>
  events.reduce((s, e) => apply(s, e, CONTENT), state);

// Score 20 − 2 − 1 = 17: passed.
const MISSED = [ids(1)[3]!, ids(1)[15]!];
const ALMOST = [ids(1)[5]!, ids(1)[6]!];
// Score 20 − 4 − 1 = 15: failed.
const FAILED = { missed: ids(1).slice(0, 4), almost: ids(1).slice(4, 6) };

describe("apply for a passed test-out", () => {
  const event = testEvent(1, "out", { missed: MISSED, almost: ALMOST });
  const state = apply(deepFreeze(emptyState()), event, CONTENT);

  it("gives every live item of the unit a card, and no other item", () => {
    expect(Object.keys(state.cards).toSorted()).toEqual(ids(1).toSorted());
    expect(ids(1)).toHaveLength(52);
  });

  // FSRS rates a first Easy at a stability of about 8.3 days; fuzz spreads
  // the due date over 6 to 10 days.
  it("saves the items not missed as typed review cards due 6 to 10 days out", () => {
    const right = ids(1).filter((id) => !MISSED.includes(id));
    for (const id of right) {
      const card = state.cards[id]!;
      expect(card).toMatchObject({ state: "review", inputMode: "typing", reps: 1, lapses: 0 });
      expect(card.introducedAtMs).toBe(AT);
      expect(card.lastReviewAtMs).toBe(AT);
      expect(card.stabilityDays).toBeCloseTo(8.3, 1);
      expect(card.dueAtMs! - AT).toBeGreaterThanOrEqual(6 * DAY_MS);
      expect(card.dueAtMs! - AT).toBeLessThanOrEqual(10 * DAY_MS);
    }
  });

  it("counts a typo as right for the card", () => {
    for (const id of ALMOST) expect(state.cards[id]!.state).toBe("review");
  });

  it("saves the missed items as typed learning cards due at the next 4 am", () => {
    for (const id of MISSED) {
      expect(state.cards[id]).toMatchObject({
        state: "learning",
        step: 0,
        stabilityDays: null,
        inputMode: "typing",
        reps: 0,
        dueAtMs: NEXT_4AM,
        introducedAtMs: AT,
      });
    }
  });

  it("seeds each card's fuzz from the event and the item", () => {
    const dues = new Set(ids(1).map((id) => state.cards[id]!.dueAtMs));
    expect(dues.size).toBeGreaterThan(2);
  });

  it("introduces the unit's lessons on the test's day", () => {
    expect(state.lessons).toEqual({ "u01-1": DAY, "u01-2": DAY, "u01-3": DAY });
  });

  it("records the attempt as passed", () => {
    expect(state.tests).toEqual({ "1": { lastDay: DAY, passed: true } });
  });

  it("counts none of its cards as the day's fresh", () => {
    expect(state.days).toEqual({});
  });

  it("gives a valid progress state", () => {
    expect(progressStateSchema.parse(state)).toEqual(state);
  });

  it("puts the next day's 4 am at the event's own offset", () => {
    // At -300, AT is 21:30 on 2026-09-29; the next day starts 09:00 UTC on 09-30.
    const west = testEvent(1, "out", { missed: MISSED }, AT, -300);
    const cards = apply(emptyState(), west, CONTENT).cards;
    expect(cards[MISSED[0]!]!.dueAtMs).toBe(Date.UTC(2026, 8, 30, 9, 0));
  });

  it("passes at exactly 16 and fails at 15.5", () => {
    const at16 = testEvent(1, "out", { missed: ids(1).slice(0, 4) });
    const at155 = testEvent(1, "out", { missed: ids(1).slice(0, 4), almost: [ids(1)[4]!] });
    expect(apply(emptyState(), at16, CONTENT).tests["1"]!.passed).toBe(true);
    expect(apply(emptyState(), at155, CONTENT).tests["1"]!.passed).toBe(false);
  });
});

describe("apply for a test-out of a unit with cards already", () => {
  const before = fold([event("lesson", "u01-1", {}, AT - DAY_MS)]);
  const state = apply(before, testEvent(1, "out", { missed: [ids(1)[0]!] }), CONTENT);

  it("leaves a card that already exists as it is, missed or not", () => {
    for (const id of live(1)
      .filter((i) => i.id.startsWith("u01-1-"))
      .map((i) => i.id)) {
      expect(state.cards[id]).toEqual(before.cards[id]);
    }
  });

  it("keeps the day a lesson was first introduced", () => {
    expect(state.lessons).toEqual({ "u01-1": "2026-09-29", "u01-2": DAY, "u01-3": DAY });
  });

  it("leaves the earlier day's fresh count alone", () => {
    expect(state.days).toEqual(before.days);
  });
});

// P19 as amended 2026-10-04: a test-out of a half-done unit. Lesson u01-1 was
// introduced a day before and one of its items answered.
describe("apply for a passed test-out of a half-done unit", () => {
  const started = live(1)
    .filter((i) => i.id.startsWith("u01-1-"))
    .map((i) => i.id);
  const fresh = ids(1).filter((id) => !started.includes(id));
  const answer = { mode: "produce", result: "ok", rating: RATING.good, ms: 1500 };
  const before = fold([
    event("lesson", "u01-1", {}, AT - DAY_MS),
    event("answer", started[0]!, answer, AT - DAY_MS + 1000),
  ]);
  // One missed item with a card from the lesson, one without.
  const missed = [started[1]!, fresh[0]!];
  const state = apply(deepFreeze(before), testEvent(1, "out", { missed }), CONTENT);

  it("leaves every card the lesson made as it was, the missed one too", () => {
    expect(started.length).toBeGreaterThan(1);
    for (const id of started) expect(state.cards[id]).toEqual(before.cards[id]);
  });

  it("saves the items without a card as Easy review cards", () => {
    for (const id of fresh.slice(1)) {
      expect(state.cards[id]).toMatchObject({ state: "review", inputMode: "typing", reps: 1 });
      expect(state.cards[id]!.stabilityDays).toBeCloseTo(8.3, 1);
    }
  });

  it("saves a missed item without a card as a learning card due at the next 4 am", () => {
    expect(state.cards[fresh[0]!]).toMatchObject({ state: "learning", dueAtMs: NEXT_4AM });
  });

  it("introduces only the remaining lessons, on the test's day", () => {
    expect(state.lessons).toEqual({ "u01-1": "2026-09-29", "u01-2": DAY, "u01-3": DAY });
  });

  it("gives every live item of the unit a card and records the pass", () => {
    expect(Object.keys(state.cards).toSorted()).toEqual(ids(1).toSorted());
    expect(state.tests).toEqual({ "1": { lastDay: DAY, passed: true } });
    expect(state.days).toEqual(before.days);
  });
});

describe("apply for a failed test-out or a gate test", () => {
  const before = fold([event("lesson", "u02-1", {}, AT - DAY_MS)]);

  it("changes only tests when a test-out fails", () => {
    const state = apply(deepFreeze(before), testEvent(1, "out", FAILED), CONTENT);
    expect(state).toEqual({ ...before, tests: { "1": { lastDay: DAY, passed: false } } });
  });

  it("changes only tests when a gate test passes", () => {
    const state = apply(before, testEvent(2, "gate"), CONTENT);
    expect(state).toEqual({ ...before, tests: { "2": { lastDay: DAY, passed: true } } });
  });

  it("keeps passed true after a failed gate test, and the last day moves", () => {
    const failed = { missed: ids(2).slice(0, 5) };
    const state = fold([
      testEvent(2, "gate", failed, AT),
      testEvent(2, "gate", {}, AT + DAY_MS),
      testEvent(2, "gate", failed, AT + 2 * DAY_MS),
    ]);
    expect(state.tests).toEqual({ "2": { lastDay: "2026-10-02", passed: true } });
  });

  it("scores a unit with fewer than 20 items out of what it asked", () => {
    // Unit 3 has 12 items: 12 asked can never reach 16.
    expect(apply(emptyState(), testEvent(3, "gate"), CONTENT).tests["3"]!.passed).toBe(false);
  });

  it("skips a test of a unit that is not in the content", () => {
    const state = emptyState();
    const data = { unit: 9, mode: "out", asked: ["u09-1-01"], almost: [], missed: [] };
    const gone = eventSchema.parse({
      id: nextId(),
      at: AT,
      offsetMin: 180,
      kind: "test",
      ref: "unit",
      data,
    });
    expect(apply(state, gone, CONTENT)).toBe(state);
  });

  it("ignores asked items the content no longer has", () => {
    const data = {
      unit: 1,
      mode: "out",
      asked: [...ids(1).slice(0, 19), "u01-9-gone"],
      almost: [],
      missed: ["u01-9-gone"],
    };
    const changed = eventSchema.parse({
      id: nextId(),
      at: AT,
      offsetMin: 180,
      kind: "test",
      ref: "unit",
      data,
    });
    const state = apply(emptyState(), changed, CONTENT);
    expect(state.tests["1"]).toEqual({ lastDay: DAY, passed: true });
    expect(Object.keys(state.cards).toSorted()).toEqual(ids(1).toSorted());
    expect(Object.values(state.cards).every((card) => card.state === "review")).toBe(true);
  });
});

describe("apply scores a test on the unit's own live items", () => {
  const scored = (data: object) =>
    apply(
      emptyState(),
      eventSchema.parse({ id: nextId(), at: AT, offsetMin: 180, kind: "test", ref: "unit", data }),
      CONTENT,
    );

  it("fails a test whose 16 right answers are another unit's phrases", () => {
    const asked = [...ids(1).slice(0, 4), ...ids(2).slice(0, 16)];
    const state = scored({ unit: 1, mode: "out", asked, almost: [], missed: [] });
    expect(state.tests["1"]).toEqual({ lastDay: DAY, passed: false });
    expect(state.cards).toEqual({});
  });

  it("fails a test whose right answers are the unit's removed phrases", () => {
    const gone = itemsOf(1)
      .filter((item) => item.removed)
      .map((item) => item.id);
    const asked = [...ids(1).slice(0, 15), ...gone];
    expect(gone).toHaveLength(3);
    const state = scored({ unit: 1, mode: "gate", asked, almost: [], missed: [] });
    expect(state.tests["1"]!.passed).toBe(false);
  });

  it("scores a mixed test only on the unit's phrases, its misses among them", () => {
    // 16 of unit 1, one missed, and 4 of unit 2, two missed: 15 of 16, not 17 of 20.
    const asked = [...ids(1).slice(0, 16), ...ids(2).slice(0, 4)];
    const missed = [ids(1)[0]!, ids(2)[0]!, ids(2)[1]!];
    const state = scored({ unit: 1, mode: "gate", asked, almost: [], missed });
    expect(state.tests["1"]!.passed).toBe(false);
  });
});

describe("replay with test events", () => {
  const answer = (ref: string, at: number) =>
    event("answer", ref, { mode: "produce", result: "ok", rating: RATING.good, ms: 1500 }, at);
  const events = [
    testEvent(1, "out", { missed: MISSED, almost: ALMOST }, AT),
    answer(ids(1)[0]!, AT + 1000),
    event("lesson", "u02-1", {}, AT + 2000),
    event("lesson", "u02-2", {}, AT + 2000),
    testEvent(4, "out", { missed: ids(4).slice(0, 6) }, AT + 3000),
    testEvent(2, "out", {}, AT + 4000),
    testEvent(2, "gate", { missed: ids(2).slice(0, 5) }, AT + DAY_MS),
    testEvent(2, "gate", {}, AT + 2 * DAY_MS),
  ];
  const state = replay(events, CONTENT);

  it("gives the same state run twice, shuffled, or folded with apply", () => {
    expect(replay(events, CONTENT)).toEqual(state);
    expect(replay([...events].reverse(), CONTENT)).toEqual(state);
    expect(replay([events[4]!, events[0]!, events[7]!, ...events], CONTENT)).toEqual(state);
    expect(fold(events)).toEqual(state);
  });

  it("adds up the tests and the cards they saved", () => {
    expect(state.tests).toEqual({
      "1": { lastDay: DAY, passed: true },
      "2": { lastDay: "2026-10-02", passed: true },
      "4": { lastDay: DAY, passed: false },
    });
    // A test-out of a unit already started still records the attempt and,
    // passed, saves only the items without a card.
    expect(Object.keys(state.cards)).toHaveLength(52 + 40);
    expect(state.cards[ids(2)[0]!]!.inputMode).toBe("tiles");
    expect(state.cards[ids(2)[25]!]!.state).toBe("review");
    expect(state.days[DAY]!.fresh).toBe(20);
  });
});
