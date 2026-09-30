import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import type { Unit } from "@/contracts/content";

import { type AudioDeps, missingClipErrors, planAudio, syncAudio } from "./audio";

const sha1 = (s: string) => createHash("sha1").update(s, "utf8").digest();
const name = (speaker: string, text: string) =>
  `${sha1(`${speaker}:${text}`).toString("hex").slice(0, 12)}.m4a`;
const VOICES = ["mari", "albert", "vesta", "kalev"];
const voiceOf = (text: string) => VOICES[sha1(text)[0]! % 4]!;

const unit = {
  unit: 1,
  title: "T",
  goal: "G",
  lessons: [
    {
      id: "l1",
      title: "L",
      situation: "S",
      grammar: "<p>g</p>",
      items: [
        { id: "a", et: "Tere!", en: "Hello!", tags: ["t:x"], words: [] },
        { id: "gone", et: "Vana", en: "Old", tags: ["t:x"], words: [], removed: true },
      ],
      shadow: ["Kuidas läheb?"],
      sound: {
        note: "<p>n</p>",
        pairs: [
          {
            tag: "s:x",
            words: [
              { et: "sada", en: "hundred" },
              { et: "saada", en: "get" },
            ],
          },
        ],
      },
    },
  ],
  dialogue: {
    id: "d1",
    title: "D",
    lines: [
      { who: "Mees", et: "Tere tulemast!", en: "Welcome!" },
      { who: "Naine", et: "Aitäh!", en: "Thanks!" },
    ],
    questions: [],
  },
} as unknown as Unit;

describe("planAudio", () => {
  it("names clips sha1(speaker:text)[:12].m4a with the right voices", () => {
    const clips = planAudio([unit]);
    expect(clips.map((c) => [c.text, c.speaker, c.file])).toEqual([
      ["Tere!", voiceOf("Tere!"), name(voiceOf("Tere!"), "Tere!")],
      ["Kuidas läheb?", voiceOf("Kuidas läheb?"), name(voiceOf("Kuidas läheb?"), "Kuidas läheb?")],
      ["sada", "mari", name("mari", "sada")],
      ["saada", "mari", name("mari", "saada")],
      ["Tere tulemast!", "kalev", name("kalev", "Tere tulemast!")],
      ["Aitäh!", "vesta", name("vesta", "Aitäh!")],
    ]);
    for (const c of clips) expect(c.file).toMatch(/^[0-9a-f]{12}\.m4a$/);
  });

  it("keeps the old app's file name for a known clip", () => {
    const item = {
      ...unit,
      lessons: [
        {
          ...unit.lessons[0]!,
          items: [{ id: "x", et: "Ma ei saa aru.", en: "x", tags: [], words: [] }],
          shadow: [],
        },
      ],
      dialogue: undefined,
    } as unknown as Unit;
    const [clip] = planAudio([item]);
    expect(clip?.speaker).toBe("vesta");
    expect(clip?.file).toBe("8d6608aeb861.m4a");
  });

  it("skips removed items and dedupes repeated text", () => {
    const twice = planAudio([unit, unit]);
    expect(twice).toHaveLength(6);
    expect(twice.some((c) => c.text === "Vana")).toBe(false);
  });
});

describe("syncAudio", () => {
  let dir: string;
  let deps: AudioDeps;
  let fetchWav: Mock<AudioDeps["fetchWav"]>;

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "veidi-audio-test-"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchWav = vi.fn<AudioDeps["fetchWav"]>(() => Promise.resolve(new Uint8Array([1, 2, 3])));
    deps = {
      fetchWav,
      convert: (_wav, out) => {
        writeFileSync(out, "m4a");
        return Promise.resolve();
      },
      sleep: () => Promise.resolve(),
    };
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("writes the expected file names and nothing else", async () => {
    const clips = planAudio([unit]);
    const res = await syncAudio(clips, dir, deps);
    expect(res).toEqual({ fetched: 6, failed: [], deleted: 0 });
    expect(readdirSync(dir).sort()).toEqual(clips.map((c) => c.file).sort());
  });

  it("does not refetch an existing clip", async () => {
    const clips = planAudio([unit]);
    writeFileSync(path.join(dir, clips[0]!.file), "old");
    const res = await syncAudio(clips, dir, deps);
    expect(res.fetched).toBe(5);
    expect(fetchWav).not.toHaveBeenCalledWith(clips[0]!.text, clips[0]!.speaker);
  });

  it("deletes stale clips and leaves other files", async () => {
    writeFileSync(path.join(dir, "stale0000000.m4a"), "x");
    writeFileSync(path.join(dir, "notes.txt"), "x");
    const res = await syncAudio(planAudio([unit]), dir, deps);
    expect(res.deleted).toBe(1);
    expect(existsSync(path.join(dir, "stale0000000.m4a"))).toBe(false);
    expect(existsSync(path.join(dir, "notes.txt"))).toBe(true);
  });

  it("reports a failed fetch, leaves the clip missing and continues", async () => {
    const clips = planAudio([unit]);
    fetchWav.mockImplementationOnce(() => Promise.reject(new Error("HTTP 500")));
    const res = await syncAudio(clips, dir, deps);
    expect(res.fetched).toBe(5);
    expect(res.failed).toEqual([`audio / ${clips[0]!.speaker} Tere!: HTTP 500`]);
    expect(existsSync(path.join(dir, clips[0]!.file))).toBe(false);
    expect(missingClipErrors(clips, dir)).toEqual([
      `audio / ${clips[0]!.file}: missing clip for "Tere!" (${clips[0]!.speaker}), run content:build`,
    ]);
  });

  it("leaves no half file when conversion fails", async () => {
    deps.convert = (_wav, out) => {
      writeFileSync(out, "half");
      return Promise.reject(new Error("ffmpeg died"));
    };
    const res = await syncAudio(planAudio([unit]), dir, deps);
    expect(res.failed).toHaveLength(6);
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe("missingClipErrors", () => {
  it("never touches the network", () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      throw new Error("network used");
    });
    const dir = mkdtempSync(path.join(tmpdir(), "veidi-audio-test-"));
    try {
      expect(missingClipErrors(planAudio([unit]), dir)).toHaveLength(6);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      rmSync(dir, { recursive: true, force: true });
      spy.mockRestore();
    }
  });
});
