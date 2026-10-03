// Plan 51: a `practice` session returns one introduced lesson's live cards,
// each once, in a hashed order and the mode modeFor gives. And no kind of
// session ends by the clock.
import { describe, expect, it } from "vitest";

import type { CardState, ProgressState } from "@/contracts/progress";
import { runKind } from "@/domain/__fixtures__/kind-session";
import {
  card,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { modeFor, newSession, planNext, type Session, type SessionKind } from "@/domain/planner";

const HOUR_MS = 3_600_000;
const U01_2 = UNIT1_ITEMS.slice(5);
const ITEMS = new Map(
  PLANNER_CONTENT.units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => [i.id, i]))),
);

const learning = (fields: Partial<CardState> = {}): CardState =>
  card({ state: "learning", step: 1, stabilityDays: 0.5, dueAtMs: NOW + HOUR_MS, ...fields });

// Unit 1 introduced: u01-2's cards in several states and modes, the removed
// u01-gone with a card, u01-1's cards settled.
const STATE: ProgressState = progress({
  lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21" },
  cards: {
    ...Object.fromEntries(UNIT1_ITEMS.map((id, n) => [id, card({ reps: n + 1 })])),
    "u01-w6": learning({ inputMode: "tiles" }),
    "u01-w7": learning(),
    "u01-gone": card(),
  },
});

const practice = (lessonId: string) =>
  runKind({
    content: PLANNER_CONTENT,
    progress: STATE,
    startMs: NOW,
    offsetMin: OFFSET,
    kind: { kind: "practice", lessonId },
  });

describe("a practice session", () => {
  it("returns exactly the lesson's live, introduced cards, each once, then ends", () => {
    const run = practice("u01-2");
    expect(run.moves.every((m) => m.kind === "card" && !m.isExtra)).toBe(true);
    expect(run.moves.map((m) => m.ref).toSorted()).toEqual(U01_2);
    expect(run.ended).toBe(true);
  });

  it("gives each card the mode modeFor gives", () => {
    for (const move of practice("u01-2").moves) {
      const id = move.ref;
      expect(move.mode).toBe(modeFor({ id, item: ITEMS.get(id)!, card: STATE.cards[id]! }));
    }
    expect(new Set(practice("u01-2").moves.map((m) => m.mode)).size).toBeGreaterThan(1);
  });

  it("gives the same order when planned twice from one state", () => {
    expect(practice("u01-2").moves).toEqual(practice("u01-2").moves);
    const session = newSession(NOW, { kind: "practice", lessonId: "u01-2" });
    const once = planNext(PLANNER_CONTENT, STATE, session, NOW, OFFSET);
    expect(planNext(PLANNER_CONTENT, STATE, session, NOW, OFFSET)).toEqual(once);
  });

  it("does not replay the lesson in its own order", () => {
    expect(practice("u01-2").moves.map((m) => m.ref)).not.toEqual(U01_2);
  });

  it("returns no activity at once for an unknown lesson or one not introduced", () => {
    // u02-1 has no lesson event, though one of its items has a card.
    const state = { ...STATE, cards: { ...STATE.cards, "u02-kohv": card() } };
    for (const lessonId of ["u09-9", "u02-1"]) {
      const session = newSession(NOW, { kind: "practice", lessonId });
      expect(planNext(PLANNER_CONTENT, state, session, NOW, OFFSET).activity).toBeNull();
    }
  });
});

describe("the clock", () => {
  // u02-1 introduced in this session an hour ago, one of its cards due now,
  // a review due: each kind has a card to give.
  const state = progress({
    lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-30" },
    cards: {
      "u01-w0": card({ dueAtMs: NOW }),
      "u02-kohv": learning({ dueAtMs: NOW, step: 0 }),
    },
  });
  const sessions: [string, Session][] = [
    ["lesson", { ...newSession(NOW - HOUR_MS, { kind: "lesson" }), lessons: ["u02-1"] }],
    ["review", newSession(NOW - HOUR_MS, { kind: "review" })],
    ["practice", newSession(NOW - HOUR_MS, { kind: "practice", lessonId: "u01-1" })],
  ];

  it.each(sessions)("still gives a %s session a card an hour after its start", (_, session) => {
    expect(planNext(PLANNER_CONTENT, state, session, NOW, OFFSET).activity).toMatchObject({
      kind: "card",
    });
  });

  it("keeps the kind it was given", () => {
    const kind: SessionKind = { kind: "practice", lessonId: "u01-1" };
    expect(newSession(NOW, kind).kind).toEqual(kind);
  });
});
