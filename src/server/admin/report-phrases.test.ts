import { describe, expect, it } from "vitest";

import { phrasesFor } from "./report-phrases";

describe("phrasesFor", () => {
  it("returns the Estonian text of known items and leaves out unknown ids", () => {
    const found = phrasesFor(["c01-1-01", "c99-9-99"]);
    expect(found.get("c01-1-01")).toBe("Tere!");
    expect(found.has("c99-9-99")).toBe(false);
  });

  it("returns nothing for no ids", () => {
    expect(phrasesFor([]).size).toBe(0);
  });
});
