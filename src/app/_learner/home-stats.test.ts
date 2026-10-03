import { describe, expect, it } from "vitest";

import {
  card,
  day,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
} from "@/domain/__fixtures__/planner-content";
import { PETAL_MS } from "@/domain/stats";

import { dueCount, petalsThisWeek } from "./home-stats";

describe("dueCount", () => {
  it("counts reviews due today or earlier and learning cards due now", () => {
    const state = progress({
      cards: {
        "u01-w0": card({ dueAtMs: NOW - 3 * DAY_MS }),
        "u01-w1": card({ dueAtMs: NOW + 1000 }),
        "u01-w2": card({ dueAtMs: NOW + DAY_MS }),
        "u01-w3": card({ state: "learning", step: 0, dueAtMs: NOW - 1000 }),
        "u01-w4": card({ state: "relearning", step: 0, dueAtMs: NOW + 60_000 }),
      },
    });
    expect(dueCount(PLANNER_CONTENT, state, NOW, OFFSET)).toBe(3);
  });

  it("ignores removed items, unknown ids and cards without a due date", () => {
    const state = progress({
      cards: {
        "u01-gone": card({ dueAtMs: NOW - DAY_MS }),
        nope: card({ dueAtMs: NOW - DAY_MS }),
        "u01-w0": card({ dueAtMs: null }),
      },
    });
    expect(dueCount(PLANNER_CONTENT, state, NOW, OFFSET)).toBe(0);
  });
});

describe("petalsThisWeek", () => {
  // NOW is Wednesday 2026-09-30, so the week runs from Monday the 28th.
  it("counts days with a petal from Monday to today, not last week's", () => {
    const state = progress({
      days: {
        "2026-09-27": day({ practiceMs: PETAL_MS }),
        "2026-09-28": day({ practiceMs: PETAL_MS }),
        "2026-09-29": day({ practiceMs: 0 }),
        "2026-09-30": day({ practiceMs: PETAL_MS }),
      },
    });
    expect(petalsThisWeek(state, NOW, OFFSET)).toBe(2);
  });

  it("gives a petal from exactly 3 minutes, not from 1 minute or 179,999 ms", () => {
    const state = progress({
      days: {
        "2026-09-28": day({ practiceMs: 60_000 }),
        "2026-09-29": day({ practiceMs: PETAL_MS - 1 }),
        "2026-09-30": day({ practiceMs: PETAL_MS }),
      },
    });
    expect(petalsThisWeek(state, NOW, OFFSET)).toBe(1);
  });

  it("is zero for a new week with nothing yet", () => {
    expect(petalsThisWeek(progress(), NOW, OFFSET)).toBe(0);
  });

  it("counts a full week as seven", () => {
    const sunday = Date.UTC(2026, 9, 4, 12);
    const days = Object.fromEntries(
      ["09-28", "09-29", "09-30", "10-01", "10-02", "10-03", "10-04"].map((d) => [
        `2026-${d}`,
        day({ practiceMs: PETAL_MS }),
      ]),
    );
    expect(petalsThisWeek(progress({ days }), sunday, OFFSET)).toBe(7);
  });
});
