// Thin loader: reads content/unit-NN.json (sorted), tags.json and sound-notes.json.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { RawUnit } from "./validate";

export const CONTENT_DIR = path.resolve(import.meta.dirname, "../../content");

function readJson(file: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  return parsed;
}

export function loadContent(dir: string = CONTENT_DIR): {
  units: RawUnit[];
  tags: unknown;
  soundNotes: unknown;
} {
  const files = readdirSync(dir)
    .filter((f) => /^unit-.*\.json$/.test(f))
    .sort();
  const units = files.map((f) => ({
    name: f.replace(/\.json$/, ""),
    data: readJson(path.join(dir, f)),
  }));
  return {
    units,
    tags: readJson(path.join(dir, "tags.json")),
    soundNotes: readJson(path.join(dir, "sound-notes.json")),
  };
}
