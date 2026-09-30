import { describe, expect, it } from "vitest";
import { z } from "zod";

import * as oldFsrsUntyped from "@/domain/fixtures/old-fsrs.mjs";
import reviewLogJson from "@/domain/fixtures/review-log.json";
import { newCard, retrievability, review } from "@/domain/srs";

// Interface only until plan 01, which replaces these tests.
describe("srs interface", () => {
  it("is not implemented before plan 01", () => {
    expect(() => newCard()).toThrow("plan 01");
    expect(() => review({} as never, 3, 0, "seed")).toThrow("plan 01");
    expect(() => retrievability({} as never, 0)).toThrow("plan 01");
  });
});

// The old scheduler is untyped JS; this is the part the tests use.
interface OldCard {
  state: "learning" | "review" | "relearning";
  step: number | null;
  S: number | null;
  D: number | null;
  due: number | null;
  last: number | null;
}
interface OldFsrs {
  newCard: () => OldCard;
  scheduler: (options?: {
    fuzz?: boolean;
    elapsedDays?: (fromMs: number, toMs: number) => number;
  }) => {
    review: (card: OldCard, g: number, nowMs: number) => OldCard;
  };
}
const oldFsrs = oldFsrsUntyped as unknown as OldFsrs;

// Answers from the old app's progress.json, reduced to what a replay needs.
const reviewLogSchema = z.array(
  z.strictObject({
    t: z.int().positive(),
    id: z.string().min(1),
    mode: z.enum(["dictate", "produce"]),
    g: z.int().min(1).max(4),
  }),
);

describe("fixtures", () => {
  it("loads the old review log as 121 answers in time order", () => {
    const log = reviewLogSchema.parse(reviewLogJson);
    expect(log).toHaveLength(121);
    for (let i = 1; i < log.length; i++) {
      expect(log[i]!.t).toBeGreaterThanOrEqual(log[i - 1]!.t);
    }
  });

  it("loads the old scheduler and reviews a new card", () => {
    const t0 = reviewLogSchema.parse(reviewLogJson)[0]!.t;
    const card = oldFsrs.scheduler({ fuzz: false }).review(oldFsrs.newCard(), 3, t0);
    expect(["learning", "review"]).toContain(card.state);
    expect(card.S).toEqual(expect.any(Number));
    expect(card.D).toEqual(expect.any(Number));
    expect(card.last).toBe(t0);
  });
});
