// Stable ids: content/ids.lock.json lists every id ever published.
// Pure: lock and parsed units in, error lines (or the next lock) out.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import type { Unit } from "@/contracts/content";

import { CONTENT_DIR } from "./load";

export const idsLockSchema = z.strictObject({
  items: z.array(z.string()),
  lessons: z.array(z.string()),
  dialogues: z.array(z.string()),
});
export type IdsLock = z.infer<typeof idsLockSchema>;

export const EMPTY_LOCK: IdsLock = { items: [], lessons: [], dialogues: [] };

// A missing file is an empty lock.
export function loadLock(dir: string = CONTENT_DIR): IdsLock {
  const file = path.join(dir, "ids.lock.json");
  if (!existsSync(file)) return EMPTY_LOCK;
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  const result = idsLockSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`ids.lock / file: ${result.error.issues.map((i) => i.message).join("; ")}`);
  }
  return result.data;
}

// Removed items stay in the file with removed: true, so they still count as present.
function collect(units: Unit[]): IdsLock {
  const items: string[] = [];
  const lessons: string[] = [];
  const dialogues: string[] = [];
  for (const u of units) {
    for (const l of u.lessons) {
      lessons.push(l.id);
      for (const i of l.items) items.push(i.id);
    }
    if (u.dialogue) dialogues.push(u.dialogue.id);
  }
  return { items, lessons, dialogues };
}

const KINDS = [
  ["items", "item", "; keep the item with removed: true"],
  ["lessons", "lesson", ""],
  ["dialogues", "dialogue", ""],
] as const;

export function checkIds(lock: IdsLock, units: Unit[]): string[] {
  const now = collect(units);
  const errors: string[] = [];
  for (const [key, label, hint] of KINDS) {
    const present = new Set(now[key]);
    for (const id of lock[key]) {
      if (!present.has(id)) errors.push(`ids.lock / ${id}: ${label} id disappeared${hint}`);
    }
  }
  return errors;
}

export function countNewIds(lock: IdsLock, units: Unit[]): number {
  const now = collect(units);
  return KINDS.reduce((n, [key]) => {
    const known = new Set(lock[key]);
    return n + new Set(now[key].filter((id) => !known.has(id))).size;
  }, 0);
}

// Adds new ids, never removes; sorted for stable diffs.
export function nextLock(lock: IdsLock, units: Unit[]): IdsLock {
  const now = collect(units);
  const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])].sort();
  return {
    items: merge(lock.items, now.items),
    lessons: merge(lock.lessons, now.lessons),
    dialogues: merge(lock.dialogues, now.dialogues),
  };
}
