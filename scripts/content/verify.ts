// Shared by content:check and content:build: validate, then check stable ids.
import { type Unit, unitSchema } from "@/contracts/content";

import { checkIds, type IdsLock, loadLock } from "./ids";
import { loadContent } from "./load";
import { validateContent } from "./validate";

export interface Verified {
  units: Unit[];
  lock: IdsLock;
  errors: string[];
}

export function verifyContent(): Verified {
  const { units: raw, tags } = loadContent();
  const errors = validateContent(raw, tags);
  if (errors.length > 0) return { units: [], lock: loadLock(), errors };
  const units = raw.map((u) => unitSchema.parse(u.data));
  const lock = loadLock();
  return { units, lock, errors: checkIds(lock, units) };
}

export function reportErrors(errors: string[]): never {
  console.error(`${errors.length} error(s):`);
  for (const line of errors) console.error(`  ${line}`);
  process.exit(1);
}
