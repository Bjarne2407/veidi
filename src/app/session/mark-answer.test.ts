import { describe, expect, it } from "vitest";

import { markAnswer } from "./mark-answer";

describe("markAnswer", () => {
  it("marks the letters that were replaced", () => {
    expect(markAnswer("Kas sa raagid inglise keelt?", "Kas sa räägid inglise keelt?")).toEqual([
      { text: "Kas sa r" },
      { text: "ää", wrong: true },
      { text: "gid inglise keelt?" },
    ]);
  });

  it("marks a letter that was left out", () => {
    expect(markAnswer("Ma ei sa aru.", "Ma ei saa aru.")).toEqual([
      { text: "Ma ei s" },
      { text: "a", wrong: true },
      { text: "a aru." },
    ]);
  });

  it("does not mark case or missing punctuation", () => {
    expect(markAnswer("ma ei saa aru", "Ma ei saa aru.")).toEqual([{ text: "Ma ei saa aru." }]);
  });

  it("ignores extra typed letters", () => {
    expect(markAnswer("kohvii", "kohvi")).toEqual([{ text: "kohvi" }]);
  });
});
