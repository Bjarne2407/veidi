import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { Unit } from "@/contracts/content";

import { coverageReport, loadKnownLemmas, parseLemmas } from "./coverage";

const dirs: string[] = [];
function tmp(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "veidi-cov-"));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text);
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function unit(items: { id: string; words: string[] }[]) {
  return {
    unit: 1,
    title: "T",
    goal: "G",
    lessons: [{ id: "l1", title: "L", situation: "S", grammar: "", items, shadow: [] }],
  } as unknown as Unit;
}

const units = [
  unit([
    { id: "i1", words: ["foo", "zork"] },
    { id: "i2", words: ["zork", "bar", "quux"] },
  ]),
];

describe("parseLemmas", () => {
  it("takes column two and skips blank and malformed lines", () => {
    expect([...parseLemmas("1\tfoo\tV\n\nlonely\n3\t \tX\r\n4\tbar\n")]).toEqual(["foo", "bar"]);
  });
});

describe("coverageReport", () => {
  it("reports words missing from the lists and merges A1 into A2", () => {
    const dir = tmp({ "eki-a1.tsv": "1\tfoo\tV\n", "eki-a2.tsv": "1\tbar\tS\n" });
    expect(loadKnownLemmas(dir)).toEqual(new Set(["foo", "bar"]));
    expect(coverageReport(units, false, dir)).toEqual([
      "note: 2 lemma(s) not in the EKI A2 list (fine for names and extra words)",
    ]);
  });

  it("lists each word with its item ids when asked", () => {
    const dir = tmp({ "eki-a2.tsv": "1\tbar\tS\n" });
    expect(coverageReport(units, true, dir).slice(1)).toEqual([
      "  foo: i1",
      "  quux: i2",
      "  zork: i1, i2",
    ]);
  });

  it("stays quiet when every word is known", () => {
    const dir = tmp({ "eki-a1.tsv": "1\tfoo\n2\tzork\n3\tbar\n4\tquux\n" });
    expect(coverageReport(units, true, dir)).toEqual([]);
  });

  it("skips coverage without throwing when the directory is missing", () => {
    const missing = path.join(tmpdir(), "veidi-cov-does-not-exist");
    expect(coverageReport(units, true, missing)).toEqual([
      "note: no internal word lists, coverage skipped",
    ]);
  });

  it("skips coverage when the directory has no list files", () => {
    expect(coverageReport(units, false, tmp({}))).toHaveLength(1);
  });
});
