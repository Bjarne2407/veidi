// content/sound-notes.json: the sound drill's feedback line per sound tag.
// Kept outside src/contracts (decision on SoundPair notes, 2026-09-30).
import { z } from "zod";

import { soundTagSchema, type Unit } from "@/contracts/content";

export const soundNotesSchema = z.record(
  soundTagSchema,
  z.strictObject({ right: z.string().min(1), wrong: z.string().min(1) }),
);
export type SoundNotes = z.infer<typeof soundNotesSchema>;

// Notes cover exactly the sound tags a pair uses: a drill can't show a tag
// without a pair, and every pair needs both lines.
export function checkSoundNotes(raw: unknown, units: Unit[]): string[] {
  const parsed = soundNotesSchema.safeParse(raw);
  if (!parsed.success) {
    return parsed.error.issues.map(
      (issue) => `sound-notes / ${issue.path.join(".") || "file"}: ${issue.message}`,
    );
  }
  const used = new Set(
    units.flatMap((u) => u.lessons.flatMap((l) => (l.sound?.pairs ?? []).map((p) => p.tag))),
  );
  const errors: string[] = [];
  for (const tag of [...used].sort()) {
    if (!(tag in parsed.data)) errors.push(`sound-notes / ${tag}: no notes for a paired tag`);
  }
  for (const tag of Object.keys(parsed.data)) {
    if (!used.has(tag)) errors.push(`sound-notes / ${tag}: no sound pair uses this tag`);
  }
  return errors;
}
