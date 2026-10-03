// Kannel sounds: a Karplus-Strong plucked string made in the browser, one
// buffer per pitch rendered once, no audio files. Ported from the round 6 mockup.
import {
  type AnswerResult,
  CHORD_INDICES,
  FLOWER_DROP_INDICES,
  nextAnswer,
  SCALE,
  tapNote,
} from "@/client/kannel-notes";

interface Voice {
  gain: number;
  damp: number;
  bright: number;
}
const PLUCK: Voice = { gain: 0.28, damp: 0.997, bright: 0.55 };
const THUD: Voice = { gain: 0.2, damp: 0.985, bright: 0.3 };
const LOW_PASS_HZ = 3600;
const BUFFER_SECONDS = 2.2;

/**
 * Fills a mono buffer with a plucked string: a softened noise burst circulating
 * in a delay line with averaging, normalised to a peak of 1.
 */
export function renderString(
  freq: number,
  sampleRate: number,
  { damp, bright }: Pick<Voice, "damp" | "bright">,
  random: () => number,
): Float32Array<ArrayBuffer> {
  const length = Math.floor(sampleRate * BUFFER_SECONDS);
  const size = Math.max(2, Math.round(sampleRate / freq));
  const out = new Float32Array(length);
  const ring = new Float32Array(size);
  let lp = 0;
  for (let i = 0; i < size; i++) {
    lp += bright * (random() * 2 - 1 - lp);
    ring[i] = lp;
  }
  let idx = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const next = (idx + 1) % size;
    const value = ring[idx] ?? 0;
    out[i] = value;
    ring[idx] = damp * 0.5 * (value + (ring[next] ?? 0));
    idx = next;
    peak = Math.max(peak, Math.abs(value));
  }
  for (let i = 0; i < length; i++) out[i] = (out[i] ?? 0) / (peak || 1);
  return out;
}

export interface KannelOptions {
  /** Read on every play, so the Sounds setting takes effect at once. */
  isEnabled: () => boolean;
  /** Returns undefined where Web Audio is missing (server, old browsers). */
  createContext?: () => AudioContext | undefined;
  random?: () => number;
}

export interface Kannel {
  /** Call from the first user gesture: creates and resumes the audio context. */
  unlock: () => void;
  playAnswer: (result: AnswerResult) => void;
  playTap: () => void;
  playFlowerDrop: () => void;
  playChord: () => void;
  /** Start a new session: the next right answer plays D4 again. */
  resetRun: () => void;
}

function defaultContext(): AudioContext | undefined {
  return typeof AudioContext === "undefined" ? undefined : new AudioContext();
}

type Pluck = (freq: number, voice: Voice, when?: number, gain?: number) => void;

/** The Web Audio side: lazy context, cached buffers, one pluck through low-pass and gain. */
function createPlucker(options: KannelOptions): { pluck: Pluck; unlock: () => void } {
  const { isEnabled, createContext = defaultContext, random = Math.random } = options;
  let ctx: AudioContext | undefined;
  const buffers = new Map<string, AudioBuffer>();

  function context(): AudioContext | undefined {
    if (ctx?.state === "closed") ctx = undefined;
    ctx ??= createContext();
    // Not "running" covers "suspended" and Safari's "interrupted".
    if (ctx && ctx.state !== "running") void ctx.resume().catch(warn);
    return ctx;
  }

  function buffer(audio: AudioContext, freq: number, voice: Voice): AudioBuffer {
    const key = `${freq}|${voice.damp}|${voice.bright}`;
    const cached = buffers.get(key);
    if (cached) return cached;
    const length = Math.floor(audio.sampleRate * BUFFER_SECONDS);
    const made = audio.createBuffer(1, length, audio.sampleRate);
    made.copyToChannel(renderString(freq, audio.sampleRate, voice, random), 0);
    buffers.set(key, made);
    return made;
  }

  const pluck: Pluck = (freq, voice, when = 0, gain = voice.gain) => {
    if (!isEnabled()) return;
    try {
      const audio = context();
      if (!audio) return;
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const level = audio.createGain();
      source.buffer = buffer(audio, freq, voice);
      filter.type = "lowpass";
      filter.frequency.value = LOW_PASS_HZ;
      level.gain.value = gain;
      source.connect(filter);
      filter.connect(level);
      level.connect(audio.destination);
      source.start(audio.currentTime + when);
    } catch (error) {
      warn(error);
    }
  };

  const unlock = () => {
    if (!isEnabled()) return;
    try {
      context();
    } catch (error) {
      warn(error);
    }
  };

  return { pluck, unlock };
}

export function createKannel(options: KannelOptions): Kannel {
  const { pluck, unlock } = createPlucker(options);
  let run = 0;
  let taps = 0;
  return {
    unlock,
    resetRun() {
      run = 0;
    },
    playAnswer(result) {
      const answer = nextAnswer(run, result);
      run = answer.run;
      pluck(answer.freq, answer.kind === "wrong" ? THUD : PLUCK);
    },
    playTap() {
      taps += 1;
      pluck(tapNote(taps), PLUCK, 0, 0.18);
    },
    playFlowerDrop() {
      FLOWER_DROP_INDICES.forEach((n, i) => {
        pluck(SCALE[n], PLUCK, i * 0.12, 0.2);
      });
    },
    playChord() {
      CHORD_INDICES.forEach((n, i) => {
        pluck(SCALE[n], PLUCK, i * 0.09, 0.22);
      });
    },
  };
}

function warn(error: unknown): void {
  // Sound is a bonus; if the browser refuses it we log and stay silent.
  console.warn("Sound unavailable", error);
}

let soundEnabled = true;

/** The Sounds setting (plan 13 owns the switch and its storage). Default on. */
export function setSoundEnabled(on: boolean): void {
  soundEnabled = on;
}

/** The app's one kannel. */
export const kannel = createKannel({ isEnabled: () => soundEnabled });
