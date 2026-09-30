import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent, RATING } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { CONTENT, LATER, lessonEvent, nextId } from "@/domain/__fixtures__/reducer-content";
import { apply, emptyState } from "@/domain/reducer";

function event(kind: string, ref: string, data: object, at = LATER): ProgressEvent {
  return eventSchema.parse({ id: nextId(), at, offsetMin: 180, kind, ref, data });
}
const answer = (ref: string, at = LATER) =>
  event("answer", ref, { mode: "tiles", result: "ok", rating: RATING.good, ms: 1200 }, at);
const fold = (state: ProgressState, events: ProgressEvent[]): ProgressState =>
  events.reduce((s, e) => apply(s, e, CONTENT), state);

const START = apply(emptyState(), lessonEvent("u01-1"), CONTENT);

describe("apply skips events for removed or unknown content", () => {
  it("skips an answer on a removed item even when the state has a card for it", () => {
    // A card left over from a content version where u01-old was not removed.
    const state: ProgressState = {
      ...START,
      cards: { ...START.cards, "u01-old": START.cards["u01-tere"]! },
    };
    expect(apply(state, answer("u01-old"), CONTENT)).toBe(state);
  });

  it("skips an answer on an item id that is not in the content", () => {
    const state: ProgressState = {
      ...START,
      cards: { ...START.cards, "u99-gone": START.cards["u01-tere"]! },
    };
    expect(apply(state, answer("u99-gone"), CONTENT)).toBe(state);
  });

  it("skips a sound pick whose tag the content no longer labels", () => {
    const state = emptyState();
    expect(apply(state, event("sound", "s:dropped", { isCorrect: true }), CONTENT)).toBe(state);
  });

  it("replays to the same state with or without the removed item's events", () => {
    const kept = [lessonEvent("u01-1"), answer("u01-tere"), answer("u01-aitah", LATER + 1)];
    const removed = [answer("u01-old", LATER + 2), answer("u01-old", LATER + 3)];
    const mixed = [kept[0]!, removed[0]!, kept[1]!, removed[1]!, kept[2]!];
    expect(fold(emptyState(), mixed)).toEqual(fold(emptyState(), kept));
  });
});
