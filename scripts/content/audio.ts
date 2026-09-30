// Audio clips: plan what the content needs, fetch what is missing from
// Neurokõne (api.tartunlp.ai), convert to m4a with ffmpeg, drop stale clips.
// File names match the old app's build.py on purpose.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import type { Lesson, Unit } from "@/contracts/content";

const run = promisify(execFile);

export const TTS_URL = "https://api.tartunlp.ai/text-to-speech/v2";
export const AUDIO_DIR = path.resolve(import.meta.dirname, "../../public/audio");

const VOICES = ["mari", "albert", "vesta", "kalev"] as const;
const PAIR_VOICE = "mari";
// Keys are role words from the dialogue "who" field, never personal names.
const SPEAKER_VOICES: Record<string, string> = { Mees: "kalev" };
const DEFAULT_SPEAKER_VOICE = "vesta";

export type ClipKind = "item" | "pair" | "dialogue";
export interface Clip {
  text: string;
  speaker: string;
  kind: ClipKind;
  file: string;
}

function sha1(s: string): Buffer {
  return createHash("sha1").update(s, "utf8").digest();
}

export function itemVoice(text: string): string {
  return VOICES[(sha1(text)[0] ?? 0) % VOICES.length] ?? PAIR_VOICE;
}

export function clipFile(speaker: string, text: string): string {
  return `${sha1(`${speaker}:${text}`).toString("hex").slice(0, 12)}.m4a`;
}

export function dialogueVoice(who: string): string {
  return SPEAKER_VOICES[who] ?? DEFAULT_SPEAKER_VOICE;
}

export const PAIR_SPEAKER = PAIR_VOICE;

function lessonClips(l: Lesson): [string, string, ClipKind][] {
  const out: [string, string, ClipKind][] = [];
  for (const i of l.items) {
    if (!i.removed) out.push([i.et, itemVoice(i.et), "item"]);
  }
  for (const line of l.shadow) out.push([line, itemVoice(line), "item"]);
  for (const p of l.sound?.pairs ?? []) {
    for (const w of p.words) out.push([w.et, PAIR_VOICE, "pair"]);
  }
  return out;
}

// Pure: every clip the content needs, deduped by file name.
export function planAudio(units: Unit[]): Clip[] {
  const wanted: [string, string, ClipKind][] = [];
  for (const u of units) {
    for (const l of u.lessons) wanted.push(...lessonClips(l));
    for (const line of u.dialogue?.lines ?? []) {
      wanted.push([line.et, dialogueVoice(line.who), "dialogue"]);
    }
  }
  const clips = new Map<string, Clip>();
  for (const [text, speaker, kind] of wanted) {
    const file = clipFile(speaker, text);
    if (!clips.has(file)) clips.set(file, { text, speaker, kind, file });
  }
  return [...clips.values()];
}

// Read-only, no network: used by content:check.
export function missingClipErrors(clips: Clip[], dir: string = AUDIO_DIR): string[] {
  return clips
    .filter((c) => !existsSync(path.join(dir, c.file)))
    .map(
      (c) => `audio / ${c.file}: missing clip for "${c.text}" (${c.speaker}), run content:build`,
    );
}

export interface AudioDeps {
  fetchWav: (text: string, speaker: string) => Promise<Uint8Array>;
  convert: (wavPath: string, outPath: string) => Promise<void>;
  sleep: (ms: number) => Promise<void>;
}

async function realFetchWav(text: string, speaker: string): Promise<Uint8Array> {
  const res = await fetch(TTS_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, speaker, speed: 1 }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/")) {
    throw new Error(`expected audio, got "${type}"; the API shape may have changed`);
  }
  const body = new Uint8Array(await res.arrayBuffer());
  const magic = (from: number) => new TextDecoder().decode(body.subarray(from, from + 4));
  if (magic(0) !== "RIFF" || magic(8) !== "WAVE") {
    throw new Error("expected a WAV body; the API shape may have changed");
  }
  return body;
}

async function realConvert(wavPath: string, outPath: string): Promise<void> {
  await run("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "wav",
    "-protocol_whitelist",
    "file",
    "-i",
    wavPath,
    "-c:a",
    "aac",
    "-b:a",
    "48k",
    "-map_metadata",
    "-1",
    "-f",
    "ipod",
    outPath,
  ]);
}

export const realAudioDeps: AudioDeps = {
  fetchWav: realFetchWav,
  convert: realConvert,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export interface AudioResult {
  fetched: number;
  failed: string[];
  deleted: number;
}

function reason(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.split("\n")[0] ?? msg;
}

export async function syncAudio(
  clips: Clip[],
  dir: string,
  deps: AudioDeps = realAudioDeps,
): Promise<AudioResult> {
  mkdirSync(dir, { recursive: true });
  const wanted = new Set(clips.map((c) => c.file));
  let deleted = 0;
  for (const f of readdirSync(dir)) {
    if (f.endsWith(".m4a.part") || (f.endsWith(".m4a") && !wanted.has(f))) {
      unlinkSync(path.join(dir, f));
      deleted++;
    }
  }

  let fetched = 0;
  const failed: string[] = [];
  const tmp = mkdtempSync(path.join(tmpdir(), "veidi-audio-"));
  try {
    for (const clip of clips) {
      const out = path.join(dir, clip.file);
      if (existsSync(out)) continue;
      if (fetched + failed.length > 0) await deps.sleep(300);
      const wav = path.join(tmp, "in.wav");
      const part = path.join(dir, `${clip.file}.part`);
      try {
        writeFileSync(wav, await deps.fetchWav(clip.text, clip.speaker));
        await deps.convert(wav, part);
        renameSync(part, out);
        fetched++;
      } catch (e) {
        rmSync(part, { force: true });
        const line = `audio / ${clip.speaker} ${clip.text}: ${reason(e)}`;
        console.error(line);
        failed.push(line);
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return { fetched, failed, deleted };
}
