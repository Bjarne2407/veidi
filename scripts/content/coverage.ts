// Word list coverage: which item words are missing from the EKI lists.
// The lists are copyrighted and stay in content/_internal/. This only reads
// them and returns values for the terminal; nothing here is written anywhere.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Unit } from "@/contracts/content";

import { CONTENT_DIR } from "./load";

export const INTERNAL_DIR = path.join(CONTENT_DIR, "_internal");

// Column 2 of each tab-separated line; blank or short lines are skipped.
export function parseLemmas(text: string): Set<string> {
  const out = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const lemma = line.split("\t")[1]?.trim();
    if (lemma) out.add(lemma);
  }
  return out;
}

function readList(dir: string, name: string): Set<string> | null {
  const file = path.join(dir, name);
  if (!existsSync(file)) return null;
  return parseLemmas(readFileSync(file, "utf8"));
}

// A2 is eki-a2 plus eki-a1: the A2 list parse dropped some words.
// Null when neither file is there.
export function loadKnownLemmas(dir: string = INTERNAL_DIR): Set<string> | null {
  const a1 = readList(dir, "eki-a1.tsv");
  const a2 = readList(dir, "eki-a2.tsv");
  if (!a1 && !a2) return null;
  return new Set([...(a1 ?? []), ...(a2 ?? [])]);
}

// word -> ids of the items that use it, for words not in `known`.
export function unknownWords(known: Set<string>, units: Unit[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const u of units) {
    for (const lesson of u.lessons) {
      for (const item of lesson.items) {
        if (item.removed) continue;
        for (const word of item.words) {
          if (known.has(word)) continue;
          const ids = out.get(word) ?? [];
          if (!ids.includes(item.id)) ids.push(item.id);
          out.set(word, ids);
        }
      }
    }
  }
  return out;
}

// Terminal lines only. Empty when there is nothing to say.
export function coverageReport(units: Unit[], listWords: boolean, dir?: string): string[] {
  const known = loadKnownLemmas(dir);
  if (!known) return ["note: no internal word lists, coverage skipped"];
  const unknown = unknownWords(known, units);
  if (unknown.size === 0) return [];
  const lines = [
    `note: ${unknown.size} lemma(s) not in the EKI A2 list (fine for names and extra words)`,
  ];
  if (listWords) {
    for (const [word, ids] of [...unknown].sort(([a], [b]) => a.localeCompare(b))) {
      lines.push(`  ${word}: ${ids.join(", ")}`);
    }
  }
  return lines;
}
