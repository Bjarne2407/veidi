// pnpm content:build: validate, lock ids, fetch missing audio.
// Then emits src/generated/content.ts (only when its text changed).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { format, resolveConfig } from "prettier";

import { tagLabelsSchema } from "@/contracts/content";

import { AUDIO_DIR, planAudio, syncAudio } from "./audio";
import { renderContent } from "./emit";
import { nextLock } from "./ids";
import { CONTENT_DIR, loadContent } from "./load";
import { reportErrors, verifyContent } from "./verify";

const { units, lock, soundNotes, errors } = verifyContent();
if (errors.length > 0) reportErrors(errors);

const lockFile = path.join(CONTENT_DIR, "ids.lock.json");
// Formatted like the prettier hook would, so a commit never rewrites it.
const nextText = await format(JSON.stringify(nextLock(lock, units)), {
  ...(await resolveConfig(lockFile)),
  filepath: lockFile,
});
if (!existsSync(lockFile) || readFileSync(lockFile, "utf8") !== nextText) {
  writeFileSync(lockFile, nextText);
  console.log("ids.lock.json updated");
}

const generatedFile = path.resolve(import.meta.dirname, "../../src/generated/content.ts");
const rendered = renderContent(units, tagLabelsSchema.parse(loadContent().tags), soundNotes);
if (!existsSync(generatedFile) || readFileSync(generatedFile, "utf8") !== rendered) {
  mkdirSync(path.dirname(generatedFile), { recursive: true });
  writeFileSync(generatedFile, rendered);
  console.log("src/generated/content.ts updated");
}

const clips = planAudio(units);
// Nothing to play, nothing to create: no stray empty public/audio.
const audio =
  clips.length > 0 || existsSync(AUDIO_DIR)
    ? await syncAudio(clips, AUDIO_DIR)
    : { fetched: 0, failed: [], deleted: 0 };

const lessons = units.reduce((n, u) => n + u.lessons.length, 0);
const items = units.reduce((n, u) => n + u.lessons.reduce((m, l) => m + l.items.length, 0), 0);
console.log(
  `${units.length} units, ${lessons} lessons, ${items} items, ${clips.length} audio clips ` +
    `(${audio.fetched} fetched, ${audio.deleted} deleted)`,
);
if (audio.failed.length > 0) {
  console.error(`${audio.failed.length} audio clip(s) failed; rerun content:build`);
  process.exit(1);
}
