import { describe, expect, it } from "vitest";

import { type Unit, unitSchema } from "@/contracts/content";

import { twoUnits } from "./emit.fixture";
import { loadContent } from "./load";
import { checkSoundNotes } from "./sound-notes";

const note = { right: "Heard it.", wrong: "Listen again." };

describe("checkSoundNotes", () => {
  it("accepts notes for exactly the paired tags", () => {
    expect(checkSoundNotes({ "s:vowels": note }, twoUnits)).toEqual([]);
  });

  it("reports a paired tag without notes and a note no pair uses", () => {
    expect(checkSoundNotes({ "s:stress": note }, twoUnits)).toEqual([
      "sound-notes / s:vowels: no notes for a paired tag",
      "sound-notes / s:stress: no sound pair uses this tag",
    ]);
  });

  it("reports a missing wrong line, an empty line and a non-sound key", () => {
    const errors = checkSoundNotes(
      { "s:vowels": { right: "Heard it." }, "s:x": { right: "", wrong: "w" }, "t:greet": note },
      twoUnits,
    );
    expect(errors).toHaveLength(3);
    expect(errors.some((e) => e.startsWith("sound-notes / s:vowels.wrong:"))).toBe(true);
    expect(errors.some((e) => e.startsWith("sound-notes / s:x.right:"))).toBe(true);
    expect(errors.some((e) => e.startsWith("sound-notes / t:greet:"))).toBe(true);
  });
});

describe("content/sound-notes.json", () => {
  const { units: raw, tags, soundNotes } = loadContent();
  const units: Unit[] = raw.map((u) => unitSchema.parse(u.data));
  const soundTags = Object.keys(tags as Record<string, string>).filter((t) => t.startsWith("s:"));

  it("has both notes for every paired sound tag in tags.json and nothing extra", () => {
    expect(checkSoundNotes(soundNotes, units)).toEqual([]);
    const keys = Object.keys(soundNotes as Record<string, unknown>).sort();
    expect(keys).toEqual(["s:length", "s:o-tilde", "s:r-sound", "s:stops", "s:umlaut"]);
    for (const key of keys) expect(soundTags).toContain(key);
  });

  it("keeps the seed lines for õ", () => {
    expect((soundNotes as Record<string, unknown>)["s:o-tilde"]).toEqual({
      right: "õ sits between o and u, with the lips spread instead of rounded.",
      wrong: "For õ the lips stay spread, for o they round. Play both again and listen for it.",
    });
  });
});
