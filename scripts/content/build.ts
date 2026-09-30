// pnpm content:build: validate, lock ids, fetch missing audio.
// Step 5 adds emitting src/generated/content.ts after the audio sync.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { AUDIO_DIR, planAudio, syncAudio } from "./audio";
import { nextLock } from "./ids";
import { CONTENT_DIR } from "./load";
import { reportErrors, verifyContent } from "./verify";

const { units, lock, errors } = verifyContent();
if (errors.length > 0) reportErrors(errors);

const lockFile = path.join(CONTENT_DIR, "ids.lock.json");
const nextText = `${JSON.stringify(nextLock(lock, units), null, 2)}\n`;
if (!existsSync(lockFile) || readFileSync(lockFile, "utf8") !== nextText) {
  writeFileSync(lockFile, nextText);
  console.log("ids.lock.json updated");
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
