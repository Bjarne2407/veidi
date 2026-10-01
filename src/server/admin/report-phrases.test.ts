import { describe, expect, it } from "vitest";

import { content } from "@/generated/content";

import { phrasesFor } from "./report-phrases";

const first = content.units[0].lessons[0].items[0];

describe("phrasesFor", () => {
  it("returns the Estonian text of known items and leaves out unknown ids", () => {
    const found = phrasesFor([first.id, "c99-9-99"]);
    expect(found.get(first.id)).toBe(first.et);
    expect(found.has("c99-9-99")).toBe(false);
  });

  it("returns nothing for no ids", () => {
    expect(phrasesFor([]).size).toBe(0);
  });
});
