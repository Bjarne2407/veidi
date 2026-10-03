// Blocked.md "09 sound drill placement": a sound drill right after the
// lesson's sound note, plus the leftover-time drills as before.
import { describe, expect, it } from "vitest";

import { activitySchema } from "@/contracts/activity";
import type { CardState, ProgressState } from "@/contracts/progress";
import {
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  SOUND_PAIRS,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { newSession, planNext, type Session } from "@/domain/planner";

const TODAY = "2026-09-30";
const DIALOGUE_DONE = { "u01-dialogue": { day: TODAY, score: 1, of: 1 } };

// A card just introduced: learning, due now.
const fresh = (): CardState =>
  card({
    state: "learning",
    step: 0,
    stabilityDays: null,
    difficulty: null,
    dueAtMs: NOW,
    reps: 0,
  });

const freshCards = (ids: readonly string[]): Record<string, CardState> =>
  Object.fromEntries(ids.map((id) => [id, fresh()]));

// u01-1 (sounds s:length and s:vowel) introduced a moment ago, its cards due.
const justU011 = (fields: Partial<ProgressState> = {}): ProgressState =>
  progress({
    lessons: { "u01-1": TODAY },
    cards: freshCards(UNIT1_ITEMS.slice(0, 5)),
    ...fields,
  });

const afterLesson = (id: string, fields: Partial<Session> = {}): Session => ({
  ...newSession(NOW - 2 * 60_000, 10),
  lessons: [id],
  ...fields,
});

const plan = (state: ProgressState, session: Session) =>
  planNext(PLANNER_CONTENT, state, session, NOW, OFFSET);

describe("planNext: sound drill after the lesson's sound note", () => {
  it("drills the lesson's least accurate sound before its cards, without counting an extra", () => {
    const state = justU011({
      tags: { "s:length": { accuracy: 0.8, count: 10 }, "s:vowel": { accuracy: 0.2, count: 10 } },
    });
    const session = afterLesson("u01-1");
    const result = plan(state, session);
    expect(result.activity).toEqual({ kind: "sound", tag: "s:vowel", pairs: [SOUND_PAIRS.kala] });
    expect(() => activitySchema.parse(result.activity)).not.toThrow();
    expect(result.session).toBe(session);
  });

  it("picks among the new lesson's sounds only, with pairs from every introduced lesson", () => {
    // s:vowel (u01-1 only) is the weakest, but u01-2's note is about s:length.
    const state = progress({
      lessons: { "u01-1": "2026-09-29", "u01-2": TODAY },
      cards: freshCards(UNIT1_ITEMS.slice(5)),
      tags: { "s:length": { accuracy: 0.9, count: 10 }, "s:vowel": { accuracy: 0.1, count: 10 } },
    });
    expect(plan(state, afterLesson("u01-2")).activity).toEqual({
      kind: "sound",
      tag: "s:length",
      pairs: [SOUND_PAIRS.sada, SOUND_PAIRS.lina],
    });
  });

  it("goes on to the lesson's cards once one of its sounds is drilled", () => {
    const session = afterLesson("u01-1", { soundDone: new Set(["s:length"]) });
    expect(plan(justU011(), session).activity).toMatchObject({ kind: "card", id: "u01-w0" });
  });

  it("skips the note drill when an earlier lesson's drill already took that sound this session", () => {
    // An open session: u01-1's note drilled s:length, then u01-2 (note: s:length only) came in.
    const state = progress({
      lessons: { "u01-1": TODAY, "u01-2": TODAY },
      cards: {
        ...Object.fromEntries(UNIT1_ITEMS.slice(0, 5).map((id) => [id, card()])),
        ...freshCards(UNIT1_ITEMS.slice(5)),
      },
    });
    const session: Session = {
      ...newSession(NOW - 2 * 60_000, null),
      lessons: ["u01-1", "u01-2"],
      soundDone: new Set(["s:length"]),
      seen: new Set(UNIT1_ITEMS.slice(0, 5)),
    };
    expect(plan(state, session).activity).toMatchObject({ kind: "card", id: "u01-w5" });
    // Without that earlier drill the note drill comes first.
    expect(plan(state, { ...session, soundDone: new Set() }).activity).toMatchObject({
      kind: "sound",
      tag: "s:length",
    });
  });

  it("goes on to a card after a lesson's note once the session drilled any sound", () => {
    // s:vowel was drilled after u01-1; u01-2's note is s:length only (plan 48: one drill).
    const state = progress({
      lessons: { "u01-1": TODAY, "u01-2": TODAY },
      cards: {
        ...Object.fromEntries(UNIT1_ITEMS.slice(0, 5).map((id) => [id, card()])),
        ...freshCards(UNIT1_ITEMS.slice(5)),
      },
    });
    const session = afterLesson("u01-2", {
      lessons: ["u01-1", "u01-2"],
      soundDone: new Set(["s:vowel"]),
      seen: new Set(UNIT1_ITEMS.slice(0, 5)),
    });
    expect(plan(state, session).activity).toMatchObject({ kind: "card", id: "u01-w5" });
  });

  it("does not put the drill mid-lesson once the lesson's cards have started", () => {
    const session = afterLesson("u01-1", { seen: new Set(["u01-w0"]) });
    expect(plan(justU011(), session).activity).toMatchObject({ kind: "card", id: "u01-w0" });
  });

  it("goes straight to the cards of a lesson without sound pairs", () => {
    const settled = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
    const state = progress({
      lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": TODAY },
      cards: { ...settled, ...freshCards(["u02-kohv", "u02-tee", "u02-vesi"]) },
      dialogues: DIALOGUE_DONE,
    });
    expect(plan(state, afterLesson("u02-1")).activity).toMatchObject({
      kind: "card",
      id: "u02-kohv",
    });
  });

  it("leaves the lesson's other sound for another session, not a filler drill", () => {
    // Cards settled for a week, dialogue played: only extras are left.
    const state = progress({
      lessons: { "u01-1": TODAY },
      cards: Object.fromEntries(
        UNIT1_ITEMS.slice(0, 5).map((id) => [id, card({ dueAtMs: NOW + 7 * DAY_MS })]),
      ),
      dialogues: DIALOGUE_DONE,
    });
    const session = afterLesson("u01-1", {
      soundDone: new Set(["s:vowel"]),
      seen: new Set(UNIT1_ITEMS.slice(0, 5)),
    });
    // No drill as a filler: with nothing left, the next lesson follows (P4).
    expect(plan(state, session).activity).toMatchObject({
      kind: "lesson",
      lesson: { id: "u01-2" },
    });
  });
});
