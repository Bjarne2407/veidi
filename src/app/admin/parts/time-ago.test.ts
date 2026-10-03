import { describe, expect, it } from "vitest";

import { timeAgo } from "./time-ago";

const now = Date.UTC(2026, 9, 30, 12);
const ago = (ms: number) => timeAgo(now - ms, now);
const MIN = 60_000;
const HOUR = 60 * MIN;

describe("timeAgo", () => {
  it.each([
    [20_000, "1 min ago"],
    [0, "1 min ago"],
    [12 * MIN, "12 min ago"],
    [59 * MIN, "59 min ago"],
    [60 * MIN, "1 hour ago"],
    [23 * HOUR, "23 hours ago"],
    [24 * HOUR, "Yesterday"],
    [47 * HOUR, "Yesterday"],
    [48 * HOUR, "2 days ago"],
    [72 * HOUR, "3 days ago"],
  ])("says %i ms as %s", (ms, text) => {
    expect(ago(ms)).toBe(text);
  });

  it("accepts dates as well as numbers", () => {
    expect(timeAgo(new Date(now - 5 * MIN), new Date(now))).toBe("5 min ago");
  });
});
