import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { Unit } from "@/contracts/content";

import { checkIds, countNewIds, type IdsLock, loadLock, nextLock } from "./ids";

function unit(itemIds: { id: string; removed?: true }[], lessonId = "l1", dialogueId?: string) {
  return {
    unit: 1,
    title: "T",
    goal: "G",
    lessons: [
      {
        id: lessonId,
        title: "L",
        situation: "S",
        grammar: "<p>g</p>",
        items: itemIds.map((i) => ({ et: "x", en: "y", tags: [], words: [], ...i })),
        shadow: [],
      },
    ],
    ...(dialogueId ? { dialogue: { id: dialogueId, title: "D", lines: [], questions: [] } } : {}),
  } as unknown as Unit;
}

const lock: IdsLock = { items: ["a", "b"], lessons: ["l1"], dialogues: ["d1"] };

describe("checkIds", () => {
  it("passes when every locked id is present", () => {
    expect(checkIds(lock, [unit([{ id: "a" }, { id: "b" }], "l1", "d1")])).toEqual([]);
  });

  it("fails with a readable line when an item id disappears", () => {
    expect(checkIds(lock, [unit([{ id: "a" }], "l1", "d1")])).toEqual([
      "ids.lock / b: item id disappeared; keep the item with removed: true",
    ]);
  });

  it("passes when the dropped item is kept with removed: true", () => {
    const units = [unit([{ id: "a" }, { id: "b", removed: true }], "l1", "d1")];
    expect(checkIds(lock, units)).toEqual([]);
  });

  it("fails when a lesson or dialogue id disappears", () => {
    const errors = checkIds(lock, [unit([{ id: "a" }, { id: "b" }], "l2")]);
    expect(errors).toEqual([
      "ids.lock / l1: lesson id disappeared",
      "ids.lock / d1: dialogue id disappeared",
    ]);
  });

  it("accepts ids that are not in the lock yet", () => {
    const units = [unit([{ id: "a" }, { id: "b" }, { id: "c" }], "l1", "d1")];
    expect(checkIds(lock, units)).toEqual([]);
    expect(countNewIds(lock, units)).toBe(1);
  });
});

describe("nextLock", () => {
  it("adds new ids sorted and keeps old ones", () => {
    const next = nextLock(lock, [unit([{ id: "c" }, { id: "a" }], "l0")]);
    expect(next).toEqual({ items: ["a", "b", "c"], lessons: ["l0", "l1"], dialogues: ["d1"] });
  });
});

describe("loadLock", () => {
  const dirs: string[] = [];
  const tmp = () => {
    const d = mkdtempSync(path.join(tmpdir(), "veidi-ids-"));
    dirs.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("treats a missing file as an empty lock", () => {
    expect(loadLock(tmp())).toEqual({ items: [], lessons: [], dialogues: [] });
  });

  it("reads a valid lock", () => {
    const dir = tmp();
    writeFileSync(path.join(dir, "ids.lock.json"), JSON.stringify(lock));
    expect(loadLock(dir)).toEqual(lock);
  });

  it("throws a readable error for a malformed lock", () => {
    const dir = tmp();
    writeFileSync(path.join(dir, "ids.lock.json"), JSON.stringify({ items: "no" }));
    expect(() => loadLock(dir)).toThrow(/^ids\.lock \/ file: .+/);
  });
});
