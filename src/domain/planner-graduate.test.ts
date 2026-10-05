import { describe, expect, it } from "vitest";

import type { AnswerMode, AnswerResult, ProgressEvent } from "@/contracts/events";
import { RATING } from "@/contracts/events";
import type { CardState } from "@/contracts/progress";
import {
  answerEvent,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
} from "@/domain/__fixtures__/planner-content";
import { lessonEvent } from "@/domain/__fixtures__/reducer-content";
import { msPerChar, ratingFor } from "@/domain/grading";
import { modeFor } from "@/domain/planner";
import { replay } from "@/domain/reducer";

// u02-vesi has a gap ("vesi"), so before P15's 2026-10-05 rule a learning
// card would fill the gap; a new card must now graduate on the whole phrase.
const ID = "u02-vesi";
const ITEM = PLANNER_CONTENT.units
  .flatMap((u) => u.lessons)
  .flatMap((l) => l.items)
  .find((i) => i.id === ID)!;
const T0 = NOW - DAY_MS;
const ANSWER_MS = 3_000;

// A new card from its lesson on, answered through the real path: the mode is
// modeFor's, the rating is ratingFor's, the card is the reducer's replay.
function newCardWalk() {
  const events: ProgressEvent[] = [lessonEvent("u02-1", T0, OFFSET)];
  let state = replay(events, PLANNER_CONTENT);
  const card = (): CardState => state.cards[ID]!;
  const mode = (): AnswerMode => modeFor({ id: ID, item: ITEM, card: card() });
  return {
    card,
    mode,
    // Answers in the card's current mode when it is due; returns the rating.
    answer(result: AnswerResult) {
      const asked = mode();
      const rating = ratingFor({
        result,
        mode: asked,
        card: card(),
        msPerChar: msPerChar(ANSWER_MS, undefined),
        speedMsPerChar: state.speedMsPerChar,
      });
      const at = Math.max(card().dueAtMs ?? T0, events.at(-1)!.at) + 1;
      events.push(answerEvent(ID, asked, result, rating, at));
      state = replay(events, PLANNER_CONTENT);
      return { asked, rating };
    },
  };
}

describe("a new card graduates only on the whole phrase", () => {
  it("builds tiles, then is asked the whole phrase, and a right one graduates it", () => {
    const walk = newCardWalk();
    expect(walk.card()).toMatchObject({ state: "learning", step: 0, inputMode: "tiles" });
    expect(walk.answer("ok")).toEqual({ asked: "tiles", rating: RATING.good });
    expect(walk.card()).toMatchObject({ state: "learning", step: 1, inputMode: "typing" });
    expect(walk.mode()).toBe("produce");

    expect(walk.answer("ok")).toEqual({ asked: "produce", rating: RATING.good });
    expect(walk.card()).toMatchObject({ state: "review", step: null, inputMode: "typing" });
  });

  it("keeps a card with a typo on the whole phrase on step 1 and asks the whole phrase again", () => {
    const walk = newCardWalk();
    walk.answer("ok");
    expect(walk.answer("almost")).toEqual({ asked: "produce", rating: RATING.hard });
    expect(walk.card()).toMatchObject({ state: "learning", step: 1, inputMode: "typing" });
    expect(walk.mode()).toBe("produce");
  });

  // A wrong whole phrase is Again, which drops the card to step 0, where it
  // fills the gap (P15); the Hard tile after the fallback keeps it there, so
  // the whole phrase comes back once a right gap fill reaches step 1.
  it("sends a card back to tiles after two wrong typed answers, and still graduates only on the whole phrase", () => {
    const walk = newCardWalk();
    walk.answer("ok");
    expect(walk.answer("wrong")).toEqual({ asked: "produce", rating: RATING.again });
    expect(walk.card()).toMatchObject({ state: "learning", step: 0, inputMode: "typing" });
    expect(walk.answer("wrong")).toEqual({ asked: "cloze", rating: RATING.again });
    expect(walk.card()).toMatchObject({ state: "learning", step: 0, inputMode: "tiles" });
    expect(walk.mode()).toBe("tiles");

    expect(walk.answer("ok")).toEqual({ asked: "tiles", rating: RATING.hard });
    expect(walk.card()).toMatchObject({ state: "learning", step: 0, inputMode: "typing" });
    expect(walk.answer("ok")).toEqual({ asked: "cloze", rating: RATING.good });
    expect(walk.card()).toMatchObject({ state: "learning", step: 1, inputMode: "typing" });
    expect(walk.mode()).toBe("produce");

    expect(walk.answer("ok")).toEqual({ asked: "produce", rating: RATING.good });
    expect(walk.card()).toMatchObject({ state: "review", step: null });
  });
});
