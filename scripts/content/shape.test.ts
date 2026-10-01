import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { liveStrings, shapeCommand, shapeReport } from "./shape";
import { shapeUnits } from "./shape.fixture";

const ROOT = path.resolve(import.meta.dirname, "../..");

// The lines between "== name ==" and the next blank line.
function section(lines: string[], name: string): string[] {
  const start = lines.indexOf(`== ${name} ==`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = lines.indexOf("", start);
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

const report = shapeReport(shapeUnits);
const lessons = section(report, "lessons");
const units = section(report, "units");
const singleUse = section(report, "single-use lemmas");

// A unit's block in the units section: its summary line and the indented lines under it.
function unitBlock(unit: number): string[] {
  const start = units.findIndex((line) => line.startsWith(`unit ${unit}:`));
  const rest = units.slice(start + 1);
  const end = rest.findIndex((line) => !line.startsWith("  "));
  return [units[start]!, ...(end === -1 ? rest : rest.slice(0, end))];
}

const dirs: string[] = [];
function contentDir(lock?: { items: string[]; lessons: string[]; dialogues: string[] }): string {
  const dir = mkdtempSync(path.join(tmpdir(), "veidi-shape-"));
  dirs.push(dir);
  for (const u of shapeUnits) {
    const name = `unit-${String(u.unit).padStart(2, "0")}.json`;
    writeFileSync(path.join(dir, name), JSON.stringify(u));
  }
  writeFileSync(path.join(dir, "tags.json"), "{}");
  writeFileSync(path.join(dir, "sound-notes.json"), "{}");
  if (lock) writeFileSync(path.join(dir, "ids.lock.json"), JSON.stringify(lock));
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("shapeReport lessons", () => {
  it("prints each lesson's live item ids, item count and new lemmas", () => {
    expect(lessons.slice(0, 6)).toEqual([
      "u05-1 (unit 5): items 2, new lemmas 3, introduces g:first",
      "  ids: f05-1-01 f05-1-04",
      "  new: alfa beeta gamma",
      "u05-2 (unit 5): items 2, new lemmas 1",
      "  ids: f05-2-01 f05-2-02",
      "  new: delta",
    ]);
  });

  it("leaves a removed item out of the lesson size and the id list", () => {
    expect(lessons.join("\n")).not.toContain("f05-1-02");
    expect(lessons.join("\n")).not.toContain("f05-1-03");
    expect(lessons[0]).toContain("items 2,");
  });

  it("marks the lesson that introduces a g: tag and not the next one that reuses it", () => {
    expect(lessons[0]).toMatch(/, introduces g:first$/);
    expect(lessons[3]).toBe("u05-2 (unit 5): items 2, new lemmas 1");
  });

  it("moves the marker to the next lesson with a live carrier when the first carrier is removed", () => {
    expect(lessons[0]).not.toContain("g:late");
    expect(lessons[6]).toBe("u06-1 (unit 6): items 2, new lemmas 5, introduces g:late");
  });

  it("counts a lemma first seen in a removed item as new in its first live item", () => {
    expect(lessons[8]).toBe("  new: jagatud eps zeeta eeta teeta");
  });

  it("prints a dash for a lesson without new lemmas", () => {
    expect(lessons.slice(9)).toEqual([
      "u11-1 (unit 11): items 2, new lemmas 0, introduces g:modal-verbs g:simple-past",
      "  ids: f11-1-01 f11-1-02",
      "  new: -",
    ]);
  });
});

describe("shapeReport ids", () => {
  const ids = section(report, "ids");

  it("prints one lesson and item pair per line in course order", () => {
    expect(ids).toEqual([
      "u05-1 f05-1-01",
      "u05-1 f05-1-04",
      "u05-2 f05-2-01",
      "u05-2 f05-2-02",
      "u06-1 c11-1-01",
      "u06-1 f06-1-02",
      "u11-1 f11-1-01",
      "u11-1 f11-1-02",
    ]);
  });

  it("pairs an item with the lesson it sits in, not the one its id names", () => {
    expect(ids).toContain("u06-1 c11-1-01");
    expect(ids).toContain("u05-1 f05-1-01");
  });
});

describe("shapeReport items", () => {
  const items = section(report, "items");

  it("prints an item with three new lemmas without a flag", () => {
    expect(items).toContain("f05-1-01 new 3");
  });

  it("flags an item with four new lemmas", () => {
    expect(items).toContain("f06-1-02 new 4 flagged");
    expect(items.filter((line) => line.endsWith(" flagged"))).toHaveLength(1);
  });

  it("neither prints nor flags a removed item that would bring four new lemmas", () => {
    expect(items).toHaveLength(8);
    expect(items.join("\n")).not.toContain("f05-1-02");
  });
});

describe("shapeReport units", () => {
  it("prints the table counts of each unit", () => {
    expect(unitBlock(5)[0]).toBe(
      "unit 5: lessons 2, items 4 (2, 2), new lemmas 4 (3, 1), mean phrase length 2.00, back in a later unit 2 (50%), single-use 1",
    );
    expect(unitBlock(11)[0]).toBe(
      "unit 11: lessons 1, items 2 (2), new lemmas 0 (0), mean phrase length 2.50, no later unit yet, single-use 0",
    );
  });

  it("counts a c11 item placed in unit 6 in unit 6", () => {
    expect(unitBlock(6)[0]).toBe(
      "unit 6: lessons 1, items 2 (2), new lemmas 5 (5), mean phrase length 3.00, back in a later unit 0 (0%), single-use 5",
    );
    expect(unitBlock(6)).toContain("  tag g:late 1");
    expect(unitBlock(11).join("\n")).not.toContain("g:late");
  });

  it("prints the g: tags a unit introduces and the item count per g: tag", () => {
    expect(unitBlock(5)).toContain("  introduces: g:first");
    expect(unitBlock(5)).toContain("  tag g:first 3");
    expect(unitBlock(5).join("\n")).not.toContain("g:late");
    expect(unitBlock(11)).toContain("  tag g:modal-verbs 2");
    expect(unitBlock(11)).toContain("  tag g:simple-past 1");
  });

  it("counts one pattern item with a time tag and skips the one without", () => {
    expect(unitBlock(11).filter((line) => line.startsWith("  time "))).toEqual([
      "  time g:modal-verbs 1",
      "  time g:liking 0",
      "  time g:place-words 0",
      "  time g:genitive-possession 0",
    ]);
    expect(unitBlock(5)).toContain("  time g:modal-verbs 0");
  });

  it("lists a proper name per unit and keeps it out of every lemma tally", () => {
    expect(unitBlock(5)).toContain("  names: Tartu");
    expect(unitBlock(6)).toContain("  names: -");
    expect(lessons.join("\n")).not.toContain("Tartu");
    expect(singleUse.join("\n")).not.toContain("Tartu");
    expect(section(report, "items")).toContain("f05-1-04 new 0");
  });
});

describe("shapeReport single-use lemmas", () => {
  it("groups lemmas in exactly one live item by the unit that introduces them, with a count", () => {
    expect(singleUse).toEqual([
      "unit 5: 1",
      "  gamma f05-1-01",
      "unit 6: 5",
      "  jagatud c11-1-01",
      "  eps f06-1-02",
      "  zeeta f06-1-02",
      "  eeta f06-1-02",
      "  teeta f06-1-02",
      "unit 11: 0",
    ]);
  });

  it("lists a lemma shared by a removed and one live item as single-use", () => {
    expect(singleUse).toContain("  gamma f05-1-01");
    expect(singleUse).toContain("  jagatud c11-1-01");
  });

  it("lists the single-use lemma of a c11 item placed in unit 6 under unit 6", () => {
    const at = singleUse.indexOf("  jagatud c11-1-01");
    expect(at).toBeGreaterThan(singleUse.indexOf("unit 6: 5"));
    expect(at).toBeLessThan(singleUse.indexOf("unit 11: 0"));
  });

  it("keeps a lemma that only a removed item has out of every tally", () => {
    for (const lemma of ["kadunud", "kao", "kustunud"]) {
      expect(report.join("\n")).not.toMatch(new RegExp(`\\b${lemma}\\b`));
    }
    expect(section(report, "totals")).toContain("lemmas 9");
  });
});

describe("shapeReport untagged and totals", () => {
  it("lists the live items without a t: and without a g: tag, not the removed untagged one", () => {
    expect(section(report, "untagged")).toEqual([
      "without t: 1",
      "  f05-1-04",
      "without g: 1",
      "  f05-2-02",
    ]);
  });

  it("sums the course over live items only", () => {
    expect(section(report, "totals")).toEqual([
      "units 3",
      "lessons 4",
      "live items 8",
      "lemmas 9",
      "proper names 1",
      "single-use 6",
      "back in a later unit 2 of 9",
      "mean phrase length 2.38",
      "grammar tags 4",
      "flagged 1",
      "without t: 1",
      "without g: 1",
    ]);
  });
});

describe("liveStrings", () => {
  it("prints the live et, alt, cloze and shadow strings sorted and leaves a removed item's out", () => {
    const strings = liveStrings(shapeUnits);
    expect(strings).toEqual([
      "Alfa Tartus.",
      "Alfa beeta gamma ka.",
      "Alfa beeta gamma.",
      "Alfa delta jälle.",
      "Alfa delta.",
      "Alfa eile.",
      "Beeta.",
      "Eps zeeta eeta teeta.",
      "Jagatud asi.",
      "Varju rida.",
      "beeta",
    ]);
    // The removed items' et, alt and cloze.
    for (const gone of ["Vana lause.", "Vana variant.", "Vana", "Sildita vana."]) {
      expect(strings).not.toContain(gone);
    }
  });
});

describe("shapeCommand", () => {
  it("returns nothing when neither --shape nor --strings is asked for", () => {
    expect(shapeCommand([])).toBeUndefined();
    expect(shapeCommand(["--words"])).toBeUndefined();
  });

  it("reads the directory given with --content for --shape and --strings", () => {
    const dir = contentDir();
    expect(shapeCommand(["--shape", "--content", dir])).toEqual([
      ...report,
      "ids not in the lock 14",
    ]);
    expect(shapeCommand(["--strings", "--content", dir])).toEqual(liveStrings(shapeUnits));
  });

  it("counts only the ids the directory's lock does not hold", () => {
    const lock = { items: ["f05-1-01", "f05-1-02"], lessons: ["u05-1"], dialogues: [] };
    const out = shapeCommand(["--shape", "--content", contentDir(lock)]);
    expect(out?.at(-1)).toBe("ids not in the lock 11");
  });

  it("refuses a directory that lost a locked id", () => {
    const lock = { items: ["gone-01"], lessons: [], dialogues: [] };
    expect(() => shapeCommand(["--shape", "--content", contentDir(lock)])).toThrow(
      "ids.lock / gone-01: item id disappeared",
    );
  });

  it("refuses --content without a directory or without a report to print", () => {
    expect(() => shapeCommand(["--shape", "--content"])).toThrow("--content needs a directory");
    expect(() => shapeCommand(["--content", "--shape"])).toThrow("--content needs a directory");
    expect(() => shapeCommand(["--content", "x"])).toThrow("--content needs --shape or --strings");
    expect(() => shapeCommand(["--shape", "--strings"])).toThrow("not both");
  });
});

describe("pnpm content:check --shape --content <dir>", () => {
  function run(args: string[]): string[] {
    const tsx = path.join(ROOT, "node_modules/.bin/tsx");
    const out = execFileSync(tsx, [path.join(ROOT, "scripts/content/check.ts"), ...args], {
      cwd: ROOT,
      encoding: "utf8",
    });
    return out.trimEnd().split("\n");
  }

  it("prints the fixture's ids, not the real content's", { timeout: 60_000 }, () => {
    const out = run(["--shape", "--content", contentDir()]);
    expect(section(out, "ids")).toEqual(section(report, "ids"));
    expect(out.join("\n")).not.toContain("u01-1");
    const real = run(["--shape"]);
    expect(section(real, "ids")[0]).toMatch(/^u01-1 /);
    expect(real.join("\n")).not.toContain("f05-1-01");
  });
});

// The second test of the step: the real course, read from the same --shape lines.
describe("the real content", () => {
  const MAX_LESSON_ITEMS = 13;
  let real: string[] | undefined;
  const realReport = () => (real ??= shapeCommand(["--shape"]) ?? []);

  it("has at most 13 live items in every lesson", () => {
    const sizes = section(realReport(), "lessons")
      .map((line) => /^(\S+) \(unit \d+\): items (\d+),/.exec(line))
      .filter((match) => match !== null)
      .map((match) => ({ lesson: match[1], items: Number(match[2]) }));
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.filter((size) => size.items > MAX_LESSON_ITEMS)).toEqual([]);
  });

  it("has 3 lessons in each of units 1 to 5 and 4 in each of units 6 to 12", () => {
    const counts = section(realReport(), "units")
      .map((line) => /^unit (\d+): lessons (\d+),/.exec(line))
      .filter((match) => match !== null)
      .map((match) => `unit ${match[1]}: ${match[2]} lessons`);
    const lessonsIn = (unit: number) => (unit <= 5 ? 3 : 4);
    expect(counts).toEqual(
      Array.from({ length: 12 }, (_, i) => `unit ${i + 1}: ${lessonsIn(i + 1)} lessons`),
    );
  });

  it("has no live item without a t: tag and none without a g: tag", () => {
    expect(section(realReport(), "untagged")).toEqual(["without t: 0", "without g: 0"]);
  });
});
