import { describe, expect, it } from "vitest";

import { activitySchema } from "@/contracts/activity";
import { contentSchema } from "@/contracts/content";
import type { CardState, ProgressState, TagState } from "@/contracts/progress";
import {
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  SOUND_PAIRS,
} from "@/domain/__fixtures__/planner-content";
import { newSession, planNext, type Session, soundPairs } from "@/domain/planner";

const MIN = 60_000;
const FINISHED = { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" };
const DIALOGUE = PLANNER_CONTENT.units[0]!.dialogue!;
const DIALOGUE_DONE = { [DIALOGUE.id]: { day: "2026-09-25", score: 1, of: 1 } };

// Reviewed `days` ago with S = 10, not due for a week: recall drops with days.
const aged = (days: number): CardState => card({ lastReviewAtMs: NOW - days * DAY_MS });
const tag = (accuracy: number, count = 10): TagState => ({ accuracy, count });

// Every lesson and the dialogue done, nothing due: only extras are left.
const extras = (fields: Partial<ProgressState> = {}): ProgressState =>
  progress({ lessons: FINISHED, dialogues: DIALOGUE_DONE, ...fields });

const plan = (state: ProgressState, session: Session = newSession(NOW, 10)) =>
  planNext(PLANNER_CONTENT, state, session, NOW, OFFSET);

describe("fixture", () => {
  it("is valid content", () => {
    expect(() => contentSchema.parse(PLANNER_CONTENT)).not.toThrow();
  });
});

describe("planNext extras: dialogue", () => {
  it("offers the unplayed dialogue of a finished unit, without counting an extra", () => {
    const session = newSession(NOW, 10);
    const result = plan(progress({ lessons: FINISHED }), session);
    expect(result.activity).toEqual({ kind: "dialogue", unit: 1, dialogue: DIALOGUE });
    expect(result.session).toBe(session);
  });

  it("skips a dialogue played this session or before", () => {
    const session = { ...newSession(NOW, 10), dialoguesDone: new Set([DIALOGUE.id]) };
    expect(plan(progress({ lessons: FINISHED }), session).activity?.kind).not.toBe("dialogue");
    expect(plan(extras()).activity?.kind).not.toBe("dialogue");
  });

  it("waits until every lesson of the unit is introduced", () => {
    // 30 s left: too little for lesson u01-2.
    const session = newSession(NOW - 570_000, 10);
    const result = plan(progress({ lessons: { "u01-1": "2026-09-20" } }), session);
    expect(result.activity?.kind).toBe("sound");
  });
});

describe("planNext extras: weak spots", () => {
  it("counts one extra and picks the least recalled card of the weakest tag", () => {
    const state = extras({
      cards: { "u01-w0": aged(9), "u01-w5": aged(5) },
      tags: { "g:case": tag(0.3), "g:greeting": tag(0.6) },
    });
    const session = newSession(NOW, 10);
    const result = plan(state, session);
    expect(result.activity).toMatchObject({
      kind: "card",
      id: "u01-w5",
      isExtra: true,
      focus: "g:case",
    });
    expect(() => activitySchema.parse(result.activity)).not.toThrow();
    expect(result.session).toEqual({ ...session, extraCount: 1 });
    expect(session.extraCount).toBe(0);
  });

  it("never focuses on a sound tag", () => {
    const state = extras({
      cards: { "u01-w9": aged(9), "u01-w0": aged(5) },
      tags: { "s:length": tag(0.1), "g:greeting": tag(0.5) },
    });
    expect(plan(state).activity).toMatchObject({ id: "u01-w0", focus: "g:greeting" });
  });

  it("matches a weak exercise mode tag by the card's mode", () => {
    const state = extras({
      cards: { "u01-w0": aged(9), "u02-vesi": aged(5) },
      tags: { "m:cloze": tag(0.2) },
    });
    expect(plan(state).activity).toEqual({
      kind: "card",
      id: "u02-vesi",
      mode: "cloze",
      isExtra: true,
      focus: "m:cloze",
    });
  });

  it("skips cards seen this session, still well recalled or still learning", () => {
    const state = extras({
      cards: {
        "u01-w5": aged(9),
        "u01-w6": aged(0),
        "u01-w7": card({ state: "learning", step: 0, lastReviewAtMs: NOW - 9 * DAY_MS }),
        "u01-w8": aged(5),
      },
      tags: { "g:case": tag(0.3) },
    });
    const session = { ...newSession(NOW, 10), seen: new Set(["u01-w5"]) };
    expect(plan(state, session).activity).toMatchObject({ id: "u01-w8", focus: "g:case" });
  });

  it("does not focus on a weak tag whose cards are all recalled at 97% or more", () => {
    const state = extras({
      cards: { "u01-w5": aged(0), "u01-w0": aged(9) },
      tags: { "g:case": tag(0.3) },
    });
    const activity = plan(state).activity;
    expect(activity).toMatchObject({ id: "u01-w0", isExtra: true });
    expect(activity).not.toHaveProperty("focus");
  });

  it("moves on to the next weak tag when one has no cards to offer", () => {
    const state = extras({
      cards: { "u01-w0": aged(5) },
      tags: { "g:case": tag(0.2), "g:greeting": tag(0.4), "t:food": tag(0.1, 4) },
    });
    expect(plan(state).activity).toMatchObject({ id: "u01-w0", focus: "g:greeting" });
  });

  it("falls back to the least recalled card with no focus", () => {
    const state = extras({ cards: { "u01-w5": aged(5), "u01-w0": aged(9) } });
    const activity = plan(state).activity;
    expect(activity).toMatchObject({ kind: "card", id: "u01-w0", isExtra: true });
    expect(activity).not.toHaveProperty("focus");
    expect(() => activitySchema.parse(activity)).not.toThrow();
  });
});

describe("planNext extras: sound drill", () => {
  const withCard = extras({ cards: { "u01-w0": aged(9) } });

  it("drills a sound on every 6th extra", () => {
    const at = (extraCount: number) => plan(withCard, { ...newSession(NOW, 10), extraCount });
    expect(at(5).activity).toEqual({
      kind: "sound",
      tag: "s:length",
      pairs: [SOUND_PAIRS.sada, SOUND_PAIRS.lina],
    });
    expect(at(5).session.extraCount).toBe(6);
    expect(at(4).activity?.kind).toBe("card");
    expect(at(11).activity?.kind).toBe("sound");
  });

  it("drills the least accurate sound not done this session", () => {
    const session = { ...newSession(NOW, 10), extraCount: 5 };
    const state = extras({ tags: { "s:length": tag(0.9), "s:vowel": tag(0.2) } });
    expect(plan(state, session).activity).toEqual({
      kind: "sound",
      tag: "s:vowel",
      pairs: [SOUND_PAIRS.kala],
    });
    const lengthDone = { ...session, soundDone: new Set(["s:length"]) };
    expect(plan(withCard, lengthDone).activity).toMatchObject({ tag: "s:vowel" });
  });

  it("offers a card on the 6th extra when every sound is done", () => {
    const session = {
      ...newSession(NOW, 10),
      extraCount: 5,
      soundDone: new Set(["s:length", "s:vowel"]),
    };
    expect(plan(withCard, session).activity).toMatchObject({ id: "u01-w0", isExtra: true });
  });

  it("falls back to a sound drill when no card is left", () => {
    expect(plan(extras()).activity).toMatchObject({ kind: "sound", tag: "s:length" });
  });

  it("returns no activity when nothing is left, still counting the extra", () => {
    const session = { ...newSession(NOW, 10), soundDone: new Set(["s:length", "s:vowel"]) };
    expect(plan(extras(), session)).toEqual({
      activity: null,
      session: { ...session, extraCount: 1 },
    });
  });
});

describe("soundPairs", () => {
  it("lists the pairs of introduced lessons, repeats included", () => {
    const state = progress({ lessons: FINISHED });
    expect(soundPairs(PLANNER_CONTENT, state)).toEqual([
      SOUND_PAIRS.sada,
      SOUND_PAIRS.kala,
      SOUND_PAIRS.sada,
      SOUND_PAIRS.lina,
    ]);
    expect(soundPairs(PLANNER_CONTENT, progress())).toEqual([]);
  });

  it("filters by tag", () => {
    const state = progress({ lessons: { "u01-1": "2026-09-20" } });
    expect(soundPairs(PLANNER_CONTENT, state, "s:vowel")).toEqual([SOUND_PAIRS.kala]);
  });
});

describe("card mode", () => {
  const review = (id: string, startMs: number, nowMs = NOW) =>
    planNext(
      PLANNER_CONTENT,
      progress({
        lessons: FINISHED,
        dialogues: DIALOGUE_DONE,
        cards: { [id]: card({ dueAtMs: NOW }) },
      }),
      newSession(startMs, 10),
      nowMs,
      OFFSET,
    ).activity;

  const modeOf = (id: string, startMs: number, nowMs = NOW) => {
    const activity = review(id, startMs, nowMs);
    return activity?.kind === "card" ? activity.mode : null;
  };

  it("uses fill-the-gap for an item with a gap", () => {
    expect(review("u02-vesi", NOW)).toMatchObject({ id: "u02-vesi", mode: "cloze" });
  });

  it("produces a learning card", () => {
    const state = extras({
      cards: { "u01-w0": card({ state: "learning", step: 0, dueAtMs: NOW }) },
    });
    expect(plan(state).activity).toMatchObject({ id: "u01-w0", mode: "produce" });
  });

  it("dictates about a third of review cards and produces the rest, stable per session", () => {
    const starts = Array.from({ length: 200 }, (_, n) => NOW - n * 1_000);
    const modes = starts.map((start) => modeOf("u01-w0", start));
    const dictated = modes.filter((mode) => mode === "dictate").length;
    expect(modes.filter((mode) => mode === "produce")).toHaveLength(200 - dictated);
    expect(dictated).toBeGreaterThan(40);
    expect(dictated).toBeLessThan(100);
    // Re-planned later in the same session, the card keeps its mode.
    for (const start of starts.slice(0, 20)) {
      const first = modeOf("u01-w0", start);
      for (const later of [MIN, 3 * MIN, 5 * MIN]) {
        expect(modeOf("u01-w0", start, NOW + later)).toBe(first);
      }
    }
  });

  it("varies the mode between cards in one session", () => {
    const ids = ["u01-w0", "u01-w1", "u01-w2", "u01-w3", "u01-w4", "u01-w5", "u01-w6", "u01-w7"];
    expect(new Set(ids.map((id) => modeOf(id, NOW)))).toEqual(new Set(["dictate", "produce"]));
  });
});
