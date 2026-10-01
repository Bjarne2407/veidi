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

  it("keeps the gap fill for learning and relearning cards that have one", () => {
    for (const state of ["learning", "relearning"] as const) {
      for (let reps = 0; reps < 20; reps++) {
        expect(modeFor({ id: "u02-vesi", item: GAP, card: card({ state, reps }) })).toBe("cloze");
        expect(modeFor({ id: "u01-w0", item: NO_GAP, card: card({ state, reps }) })).toBe(
          "produce",
        );
      }
    }
  });

  it("gives tiles while the card is on tiles, review or not", () => {
    expect(modeFor({ id: "u02-vesi", item: GAP, card: card({ inputMode: "tiles" }) })).toBe(
      "tiles",
    );
    expect(
      modeFor({ id: "u02-vesi", item: GAP, card: card({ state: "learning", inputMode: "tiles" }) }),
    ).toBe("tiles");
  });
});
