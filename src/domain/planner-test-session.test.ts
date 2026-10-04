// Plan 57: a `test` session asks its sample's questions in order as card
// activities, nothing else, then ends. It is planned only when the test is
// offered at its start, and the clock never moves it.
import { describe, expect, it } from "vitest";

import type { Activity } from "@/contracts/activity";
import { UNIT_TEST_SIZE } from "@/contracts/progress";
import { card, DAY_MS, NOW, OFFSET } from "@/domain/__fixtures__/planner-content";
import { TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { unitsDone } from "@/domain/__fixtures__/unit-test-progress";
import { newSession, planNext, type Session, type SessionKind } from "@/domain/planner";
import { planTest, unitTest } from "@/domain/unit-test";

const HOUR_MS = 3_600_000;
const TODAY = "2026-09-30";

const gate = (unit: number): SessionKind => ({ kind: "test", unit, mode: "gate" });
const out = (unit: number): SessionKind => ({ kind: "test", unit, mode: "out" });

// Plans the whole session, marking each card seen as the controller does.
function run(kind: SessionKind, progress = unitsDone([1])): (Activity | null)[] {
  let session: Session = newSession(NOW, kind);
  const shown: (Activity | null)[] = [];
  for (let n = 0; n < 30; n++) {
    const plan = planNext(TEST_CONTENT, progress, session, NOW + n * 1_000, OFFSET);
    shown.push(plan.activity);
    if (plan.activity?.kind !== "card") break;
    session = { ...plan.session, seen: new Set(plan.session.seen).add(plan.activity.id) };
  }
  return shown;
}

const asCards = (unit: number) =>
  unitTest(TEST_CONTENT, unitsDone([]), unit, NOW, OFFSET).map((q) => ({
    kind: "card",
    ...q,
    isExtra: false,
  }));

describe("a test session", () => {
  it("asks the unit's 20 questions in the sample's order, then nothing", () => {
    const shown = run(gate(1));
    expect(shown).toHaveLength(UNIT_TEST_SIZE + 1);
    expect(shown.slice(0, UNIT_TEST_SIZE)).toEqual(asCards(1));
    expect(shown.at(-1)).toBeNull();
  });

  it("plans no learning card, even one due now", () => {
    const due = unitsDone([1]);
    const learning = card({ state: "learning", step: 0, dueAtMs: NOW - HOUR_MS });
    const shown = run(gate(1), { ...due, cards: { ...due.cards, "u01-1-01": learning } });
    expect(shown.slice(0, UNIT_TEST_SIZE)).toEqual(asCards(1));
  });

  it("asks a test-out of a unit not started", () => {
    const shown = run(out(2));
    expect(shown.slice(0, UNIT_TEST_SIZE)).toEqual(asCards(2));
    expect(shown.at(-1)).toBeNull();
  });

  it("plans nothing for a gate test that is not the gate", () => {
    expect(run(gate(2))).toEqual([null]);
    expect(run(gate(1), unitsDone([]))).toEqual([null]);
  });

  it("plans nothing for a gate test already tried today", () => {
    const tried = unitsDone([1], { tests: { "1": { lastDay: TODAY, passed: false } } });
    expect(run(gate(1), tried)).toEqual([null]);
  });

  it("plans the gate test again the day after a failed one", () => {
    const tried = unitsDone([1], { tests: { "1": { lastDay: "2026-09-29", passed: false } } });
    expect(run(gate(1), tried)).toHaveLength(UNIT_TEST_SIZE + 1);
  });

  it("asks a test-out of a unit started, half done or with every lesson in, from all its items", () => {
    const half = unitsDone([1]);
    const lessons = Object.fromEntries(Object.entries(half.lessons).slice(0, 1));
    const shown = run(out(1), { ...half, lessons });
    expect(shown.slice(0, UNIT_TEST_SIZE)).toEqual(asCards(1));
    expect(shown.at(-1)).toBeNull();
    expect(run(out(1))).toHaveLength(UNIT_TEST_SIZE + 1);
  });

  it("plans nothing for a test-out of a unit passed or tried today", () => {
    expect(
      run(out(2), unitsDone([1], { tests: { "2": { lastDay: TODAY, passed: false } } })),
    ).toEqual([null]);
    expect(
      run(out(2), unitsDone([1], { tests: { "2": { lastDay: "2026-09-20", passed: true } } })),
    ).toEqual([null]);
  });

  it("plans nothing for a unit the content does not have", () => {
    expect(run(out(9))).toEqual([null]);
    expect(run(gate(9))).toEqual([null]);
  });

  it("keeps asking the same question an hour or a day later", () => {
    const progress = unitsDone([1]);
    const first = planNext(TEST_CONTENT, progress, newSession(NOW, gate(1)), NOW, OFFSET);
    for (const later of [NOW + HOUR_MS, NOW + DAY_MS]) {
      const again = planNext(TEST_CONTENT, progress, first.session, later, OFFSET);
      expect(again.activity).toEqual(first.activity);
    }
  });

  it("decides at its start, so the attempt recorded midway doesn't stop it", () => {
    const start = unitsDone([1]);
    const first = planNext(TEST_CONTENT, start, newSession(NOW, gate(1)), NOW, OFFSET);
    const tried = { ...start, tests: { "1": { lastDay: TODAY, passed: false } } };
    const again = planNext(TEST_CONTENT, tried, first.session, NOW + HOUR_MS, OFFSET);
    expect(again.activity).toEqual(first.activity);
  });

  it("refuses to plan a session of another kind as a test", () => {
    const review = newSession(NOW, { kind: "review" });
    expect(() => planTest(TEST_CONTENT, unitsDone([1]), review, NOW, OFFSET)).toThrow(/not a test/);
  });
});
