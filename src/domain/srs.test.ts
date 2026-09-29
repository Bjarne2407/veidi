import { describe, expect, it } from "vitest";

import { newCard, retrievability, review } from "@/domain/srs";

// Interface only until plan 01, which replaces these tests.
describe("srs interface", () => {
  it("is not implemented before plan 01", () => {
    expect(() => newCard()).toThrow("plan 01");
    expect(() => review({} as never, 3, 0, "seed")).toThrow("plan 01");
    expect(() => retrievability({} as never, 0)).toThrow("plan 01");
  });
});
