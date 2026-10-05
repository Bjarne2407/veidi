import { describe, expect, it } from "vitest";

import type { Item } from "@/contracts/content";
import type { AnswerMode } from "@/contracts/events";
import { card, PLANNER_CONTENT } from "@/domain/__fixtures__/planner-content";
import { modeFor } from "@/domain/planner";

const items = PLANNER_CONTENT.units.flatMap((u) => u.lessons.flatMap((l) => l.items));
const itemById = (id: string): Item => items.find((i) => i.id === id)!;
const GAP = itemById("u02-vesi");
const NO_GAP = itemById("u01-w0");

// 1,000 review cards with synthetic ids and review counts 1–20.
function shares(item: Item): Record<AnswerMode, number> {
  const counts: Record<string, number> = { tiles: 0, cloze: 0, produce: 0, dictate: 0 };
  const n = 1000;
  for (let k = 0; k < n; k++) {
    const mode = modeFor({ id: `u${k % 12}-c${k}`, item, card: card({ reps: 1 + (k % 20) }) });
    counts[mode]! += 1;
  }
  return Object.fromEntries(
    Object.entries(counts).map(([mode, c]) => [mode, (c / n) * 100]),
  ) as Record<AnswerMode, number>;
}

describe("typed mode rotation (P15)", () => {
  it("splits review cards with a gap into ~40% gap fill, ~35% whole phrase, ~25% dictation", () => {
    const s = shares(GAP);
    expect(Math.abs(s.cloze - 40)).toBeLessThanOrEqual(5);
    expect(Math.abs(s.produce - 35)).toBeLessThanOrEqual(5);
    expect(Math.abs(s.dictate - 25)).toBeLessThanOrEqual(5);
    expect(s.tiles).toBe(0);
  });

  it("gives review cards without a gap the whole phrase in place of the gap fill", () => {
    const s = shares(NO_GAP);
    expect(s.cloze).toBe(0);
    expect(Math.abs(s.produce - 75)).toBeLessThanOrEqual(5);
    expect(Math.abs(s.dictate - 25)).toBeLessThanOrEqual(5);
  });

  it("always gives the same card and review count the same mode", () => {
    for (let reps = 1; reps <= 30; reps++) {
      const e = { id: "u02-vesi", item: GAP, card: card({ reps }) };
      const first = modeFor(e);
      for (let again = 0; again < 5; again++) {
        expect(modeFor({ ...e, card: card({ reps, dueAtMs: again, stabilityDays: again }) })).toBe(
          first,
        );
      }
    }
  });

  it("moves a card to another mode as its review count grows", () => {
    const seen = new Set(
      Array.from({ length: 20 }, (_, reps) =>
        modeFor({ id: "u02-vesi", item: GAP, card: card({ reps }) }),
      ),
    );
    expect(seen).toEqual(new Set(["cloze", "produce", "dictate"]));
  });

  it("gives a learning card on step 0 and a relearning card the gap fill if they have one", () => {
    const cases = [
      { state: "learning", step: 0 },
      { state: "relearning", step: 0 },
    ] as const;
    for (const { state, step } of cases) {
      for (let reps = 0; reps < 20; reps++) {
        expect(modeFor({ id: "u02-vesi", item: GAP, card: card({ state, step, reps }) })).toBe(
          "cloze",
        );
        expect(modeFor({ id: "u01-w0", item: NO_GAP, card: card({ state, step, reps }) })).toBe(
          "produce",
        );
      }
    }
  });

  it("gives a learning card on step 1 the whole phrase, gap or not, listening or not", () => {
    for (const listening of [true, false]) {
      for (let reps = 0; reps < 20; reps++) {
        const learning = card({ state: "learning", step: 1, reps });
        expect(modeFor({ id: "u02-vesi", item: GAP, card: learning }, listening)).toBe("produce");
        expect(modeFor({ id: "u01-w0", item: NO_GAP, card: learning }, listening)).toBe("produce");
      }
    }
  });

  it("keeps the gap fill for a relearning card on step 1", () => {
    const relearning = card({ state: "relearning", step: 1 });
    expect(modeFor({ id: "u02-vesi", item: GAP, card: relearning })).toBe("cloze");
  });

  it("gives tiles while the card is on tiles, review or not", () => {
    expect(modeFor({ id: "u02-vesi", item: GAP, card: card({ inputMode: "tiles" }) })).toBe(
      "tiles",
    );
    expect(
      modeFor({ id: "u02-vesi", item: GAP, card: card({ state: "learning", inputMode: "tiles" }) }),
    ).toBe("tiles");
    const onStep1 = card({ state: "learning", step: 1, inputMode: "tiles" });
    expect(modeFor({ id: "u02-vesi", item: GAP, card: onStep1 })).toBe("tiles");
  });
});
