import { describe, expect, it } from "vitest";

import {
  type AnswerMode,
  type AnswerResult,
  type ProgressEvent,
  RATING,
  type Rating,
} from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import {
  answerEvent,
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
} from "@/domain/__fixtures__/planner-content";
import { lessonEvent } from "@/domain/__fixtures__/reducer-content";
import { modeFor, newSession, planNext } from "@/domain/planner";
import { replay } from "@/domain/reducer";

const MIN = 60_000;
const FINISHED = { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" };
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };
const T0 = NOW - DAY_MS;

type Answer = [AnswerMode, AnswerResult, Rating];

// The lesson introduced at T0, then answers on one item a minute apart.
function answered(lesson: string, id: string, answers: Answer[]): ProgressState {
  const events: ProgressEvent[] = [
    lessonEvent(lesson, T0, OFFSET),
    ...answers.map(([mode, result, rating], n) =>
      answerEvent(id, mode, result, rating, T0 + (n + 1) * MIN),
    ),
  ];
  return replay(events, PLANNER_CONTENT);
}

// The mode planNext gives that card when it is the only one, due now. The
// card's input fields are the reducer's; only its due time is moved.
function modeOf(state: ProgressState, id: string): string | undefined {
  const cards = { [id]: { ...state.cards[id]!, dueAtMs: NOW } };
  const only = progress({ lessons: FINISHED, dialogues: DIALOGUE_DONE, cards });
  const activity = planNext(PLANNER_CONTENT, only, newSession(NOW, 10), NOW, OFFSET).activity;
  return activity?.kind === "card" && activity.id === id ? activity.mode : undefined;
}

// The typed mode the planner's own rule gives that card: by its state, gap and review count.
function typedModeOf(state: ProgressState, id: string): string {
  const items = PLANNER_CONTENT.units.flatMap((u) => u.lessons).flatMap((l) => l.items);
  const mode = modeFor({ id, item: items.find((i) => i.id === id)!, card: state.cards[id]! });
  expect(mode).not.toBe("tiles");
  return mode;
}

const TILE_OK: Answer = ["tiles", "ok", RATING.good];
const TILE_OK_AFTER_FALLBACK: Answer = ["tiles", "ok", RATING.hard];
const TYPED_WRONG: Answer = ["produce", "wrong", RATING.again];

describe("card mode: tiles before typing", () => {
  it("gives a fresh card tiles", () => {
    const state = answered("u01-1", "u01-w0", []);
    expect(state.cards["u01-w0"]!.inputMode).toBe("tiles");
    expect(modeOf(state, "u01-w0")).toBe("tiles");
  });

  it("keeps tiles after one correct tile answer", () => {
    expect(modeOf(answered("u01-1", "u01-w0", [TILE_OK]), "u01-w0")).toBe("tiles");
  });

  it("types a card settled by two correct tile answers", () => {
    const state = answered("u01-1", "u01-w0", [TILE_OK, TILE_OK]);
    expect(state.cards["u01-w0"]!.inputMode).toBe("typing");
    expect(modeOf(state, "u01-w0")).toBe(typedModeOf(state, "u01-w0"));
  });

  it("gives a card that fell back after two wrong typed answers tiles again", () => {
    const state = answered("u01-1", "u01-w0", [TILE_OK, TILE_OK, TYPED_WRONG, TYPED_WRONG]);
    expect(state.cards["u01-w0"]!.hasFallenBack).toBe(true);
    expect(modeOf(state, "u01-w0")).toBe("tiles");
  });

  it("types a fallen-back card again after one correct tile answer", () => {
    const state = answered("u01-1", "u01-w0", [
      TILE_OK,
      TILE_OK,
      TYPED_WRONG,
      TYPED_WRONG,
      TILE_OK_AFTER_FALLBACK,
    ]);
    expect(modeOf(state, "u01-w0")).toBe(typedModeOf(state, "u01-w0"));
  });

  it("gives a gap item on tiles tiles, and a typed mode once it is typed", () => {
    expect(modeOf(answered("u02-1", "u02-vesi", []), "u02-vesi")).toBe("tiles");
    const typed = answered("u02-1", "u02-vesi", [TILE_OK, TILE_OK]);
    expect(modeOf(typed, "u02-vesi")).toBe(typedModeOf(typed, "u02-vesi"));
  });

  it("can pick a weak-spot card for a weak tiles mode", () => {
    const state = progress({
      lessons: FINISHED,
      dialogues: DIALOGUE_DONE,
      cards: {
        "u01-w0": card({ lastReviewAtMs: NOW - 9 * DAY_MS }),
        "u01-w5": card({ inputMode: "tiles", lastReviewAtMs: NOW - 5 * DAY_MS }),
      },
      tags: { "m:tiles": { accuracy: 0.2, count: 10 } },
    });
    expect(planNext(PLANNER_CONTENT, state, newSession(NOW, 10), NOW, OFFSET).activity).toEqual({
      kind: "card",
      id: "u01-w5",
      mode: "tiles",
      isExtra: true,
      focus: "m:tiles",
    });
  });
});
