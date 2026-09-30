// Shared by content:check and content:build: validate, then check sound notes and stable ids.
import { type Unit, unitSchema } from "@/contracts/content";

import { checkIds, type IdsLock, loadLock } from "./ids";
import { loadContent } from "./load";
import { checkSoundNotes, type SoundNotes, soundNotesSchema } from "./sound-notes";
import { validateContent } from "./validate";

export interface Verified {
  units: Unit[];
  lock: IdsLock;
  soundNotes: SoundNotes;
  errors: string[];
}

export function verifyContent(): Verified {
  const { units: raw, tags, soundNotes: rawNotes } = loadContent();
  const errors = validateContent(raw, tags);
  if (errors.length > 0) return { units: [], lock: loadLock(), soundNotes: {}, errors };
  const units = raw.map((u) => unitSchema.parse(u.data));
  const lock = loadLock();
  const noteErrors = checkSoundNotes(rawNotes, units);
  if (noteErrors.length > 0) return { units: [], lock, soundNotes: {}, errors: noteErrors };
  const soundNotes = soundNotesSchema.parse(rawNotes);
  return { units, lock, soundNotes, errors: checkIds(lock, units) };
}

export function reportErrors(errors: string[]): never {
  console.error(`${errors.length} error(s):`);
  for (const line of errors) console.error(`  ${line}`);
  process.exit(1);
}
