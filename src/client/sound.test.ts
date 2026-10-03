import { afterEach, describe, expect, it, vi } from "vitest";

import { nextAnswer, SCALE, tapNote, WRONG_NOTE } from "@/client/kannel-notes";
import { createKannel, renderString } from "@/client/sound";

const SAMPLE_RATE = 8000;

const closeTo = (t: number): number => expect.closeTo(t, 5) as number;

/** Deterministic noise so pitch checks are stable. */
function seeded(): () => number {
  let x = 12345;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

/** A Web Audio fake that records which buffer each started source played. */
function fakeAudio(state: AudioContextState = "suspended", resumeMs = 0) {
  const started: { data: Float32Array | undefined; at: number; gain: number }[] = [];
  // Resumes at once by default; else after resumeMs, or never (Infinity), with the clock moved on.
  const run = () => {
    if (audio.state === "closed") return;
    audio.state = "running";
    if (resumeMs > 0) audio.currentTime = 2;
  };
  const resume = vi.fn(() => {
    if (resumeMs === 0) {
      run();
      return Promise.resolve();
    }
    if (resumeMs === Infinity) return new Promise<void>(() => undefined);
    return new Promise<void>((done) => {
      setTimeout(() => {
        run();
        done();
      }, resumeMs);
    });
  });
  const createBuffer = vi.fn((_channels: number, length: number) => {
    const data = new Float32Array(length);
    return {
      copyToChannel: (src: Float32Array) => {
        data.set(src);
      },
      data,
    };
  });
  const audio = {
    state,
    resume,
    sampleRate: SAMPLE_RATE,
    currentTime: 1,
    destination: {},
    createBuffer,
    createBufferSource: () => {
      const source = {
        buffer: undefined as { data: Float32Array } | undefined,
        connect: vi.fn(),
        start(at: number) {
          started.push({ data: source.buffer?.data, at, gain: lastGain });
        },
      };
      return source;
    },
    createBiquadFilter: () => ({ type: "", frequency: { value: 0 }, connect: vi.fn() }),
    createGain: () => ({
      gain: {
        set value(v: number) {
          lastGain = v;
        },
      },
      connect: vi.fn(),
    }),
  };
  let lastGain = 0;
  return { audio: audio as unknown as AudioContext, started, resume, createBuffer };
}

/** How well the buffer repeats itself every `lag` samples, after removing its mean (1 is perfect). */
function repeatScore(data: Float32Array, lag: number): number {
  const window = data.slice(0, 1500 + lag);
  const mean = window.reduce((sum, v) => sum + v, 0) / window.length;
  let cross = 0;
  let energy = 0;
  for (let i = 0; i < 1500; i++) {
    const a = (window[i] ?? 0) - mean;
    const b = (window[i + lag] ?? 0) - mean;
    cross += a * b;
    energy += a * a;
  }
  return cross / energy;
}

/** The candidate pitch whose period the buffer repeats at best. */
function detectPitch(data: Float32Array | undefined, candidates: readonly number[]) {
  if (!data) return undefined;
  const scored = candidates.map((f) => ({
    f,
    score: repeatScore(data, Math.round(SAMPLE_RATE / f)),
  }));
  return scored.reduce((best, c) => (c.score > best.score ? c : best)).f;
}

const kannelOn = (fake: { audio: AudioContext }) =>
  createKannel({ isEnabled: () => true, createContext: () => fake.audio });

function setup(enabled = true) {
  const fake = fakeAudio();
  const createContext = vi.fn(() => fake.audio);
  const isEnabled = vi.fn(() => enabled);
  const kannel = createKannel({ isEnabled, createContext, random: seeded() });
  /** Pitch of the n-th started note, read from its buffer. */
  const pitch = (n: number) => detectPitch(fake.started[n]?.data, [...SCALE, WRONG_NOTE]);
  return { ...fake, kannel, createContext, isEnabled, pitch };
}

describe("kannel note sequence", () => {
  it("climbs D4, E4, F sharp 4 on right answers in a row", () => {
    let run = 0;
    const freqs = [0, 1, 2].map(() => {
      const a = nextAnswer(run, "right");
      run = a.run;
      return a.freq;
    });
    expect(freqs).toEqual([293.66, 329.63, 369.99]);
  });

  it("counts almost as right, plays low D3 on wrong and starts again from D4", () => {
    expect(nextAnswer(1, "almost")).toEqual({ freq: 329.63, kind: "right", run: 2 });
    const wrong = nextAnswer(4, "wrong");
    expect(wrong).toEqual({ freq: 146.83, kind: "wrong", run: 0 });
    expect(nextAnswer(wrong.run, "right").freq).toBe(293.66);
  });

  it("stays on A5 once the run passes the top of the scale", () => {
    expect(nextAnswer(8, "right").freq).toBe(880);
    expect(nextAnswer(20, "right").freq).toBe(880);
  });

  it("cycles tap notes D5, E5, B from the first tap", () => {
    expect([1, 2, 3, 4].map(tapNote)).toEqual([587.33, 659.25, 493.88, 587.33]);
  });
});

describe("kannel playback", () => {
  it("plays the rising notes through the audio graph and resets on wrong", () => {
    const { kannel, started, pitch } = setup();
    for (const r of ["right", "almost", "wrong", "right"] as const) kannel.playAnswer(r);
    expect(started).toHaveLength(4);
    expect([0, 1, 2, 3].map(pitch)).toEqual([293.66, 329.63, WRONG_NOTE, 293.66]);
    kannel.playAnswer("right");
    kannel.resetRun();
    kannel.playAnswer("right");
    expect([4, 5].map(pitch)).toEqual([329.63, 293.66]);
  });

  it("renders each pitch's buffer once across repeated plays", () => {
    const { kannel, createBuffer, started } = setup();
    for (let i = 0; i < 3; i++) {
      for (const r of ["right", "right", "right", "wrong"] as const) kannel.playAnswer(r);
    }
    expect(started.length).toBe(12);
    // D4, E4, F sharp 4 and the thud: one buffer each.
    expect(createBuffer).toHaveBeenCalledTimes(4);
  });

  it("plays taps quietly, cycling D5, E5, B, and the wrong sound quieter than a right one", () => {
    const { kannel, started, pitch } = setup();
    for (let i = 0; i < 4; i++) kannel.playTap();
    expect(started.map((s) => s.gain)).toEqual([0.18, 0.18, 0.18, 0.18]);
    expect([0, 1, 2, 3].map(pitch)).toEqual([587.33, 659.25, 493.88, 587.33]);
    started.length = 0;
    kannel.playAnswer("right");
    kannel.playAnswer("wrong");
    expect(started.map((s) => s.gain)).toEqual([0.28, 0.2]);
  });

  it("rolls the four chord notes and the three falling notes over time", () => {
    const { kannel, started } = setup();
    kannel.playChord();
    expect(started.map((s) => s.at)).toEqual([1, 1.09, 1.18, 1.27].map(closeTo));
    started.length = 0;
    kannel.playFlowerDrop();
    expect(started.map((s) => s.at)).toEqual([1, 1.12, 1.24].map(closeTo));
  });

  it.each(["suspended", "interrupted"] as const)("resumes a %s context and plays", (state) => {
    const fake = fakeAudio(state);
    const createContext = vi.fn(() => fake.audio);
    const kannel = createKannel({ isEnabled: () => true, createContext });
    kannel.playTap();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(fake.resume).toHaveBeenCalledTimes(1);
    expect(fake.started).toHaveLength(1);
  });

  it("does not resume a running context, however often it is unlocked", () => {
    const fake = fakeAudio("running");
    const kannel = kannelOn(fake);
    for (let i = 0; i < 3; i++) kannel.unlock();
    kannel.playTap();
    expect(fake.resume).not.toHaveBeenCalled();
    expect(fake.started).toHaveLength(1);
  });

  it("drops a closed context and makes a new one on the next play", () => {
    const closed = fakeAudio("closed");
    const fresh = fakeAudio("running");
    const createContext = vi.fn().mockReturnValueOnce(closed.audio).mockReturnValue(fresh.audio);
    const kannel = createKannel({ isEnabled: () => true, createContext });
    kannel.unlock();
    kannel.playTap();
    expect(createContext).toHaveBeenCalledTimes(2);
    expect(closed.started).toHaveLength(0);
    expect(fresh.started).toHaveLength(1);
  });

  it("creates and plays nothing while Sounds is off", () => {
    const { kannel, createContext, started } = setup(false);
    kannel.unlock();
    kannel.playAnswer("right");
    kannel.playTap();
    kannel.playFlowerDrop();
    kannel.playChord();
    expect(createContext).not.toHaveBeenCalled();
    expect(started).toHaveLength(0);
  });

  it("stays silent and does not throw where Web Audio is missing", () => {
    const kannel = createKannel({ isEnabled: () => true, createContext: () => undefined });
    expect(() => {
      kannel.unlock();
      kannel.playAnswer("right");
      kannel.playChord();
    }).not.toThrow();
  });

  it("does not throw when the browser refuses to make a context", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const kannel = createKannel({
      isEnabled: () => true,
      createContext: () => {
        throw new Error("blocked");
      },
    });
    expect(() => {
      kannel.playTap();
    }).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("kannel while the context resumes", () => {
  function waiting(resumeMs: number) {
    vi.useFakeTimers();
    const fake = fakeAudio("suspended", resumeMs);
    return { ...fake, kannel: kannelOn(fake) };
  }
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("starts a chord once after a 50 ms resume, keeping its spacing", async () => {
    const { kannel, started, resume } = waiting(50);
    kannel.playChord();
    expect(started).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(started.map((s) => s.at)).toEqual([2, 2.09, 2.18, 2.27].map(closeTo));
    expect(resume).toHaveBeenCalled();
  });

  it.each([500, Infinity])("drops plucks after a %f ms resume, warning once", async (ms) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { kannel, started } = waiting(ms);
    kannel.playChord();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(started).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("plays nothing when resume resolves but the context stays interrupted", async () => {
    const { kannel, started, resume } = waiting(0);
    resume.mockImplementation(() => Promise.resolve());
    kannel.playTap();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(started).toHaveLength(0);
  });

  it("asks to resume on every unlock but warns once while it stays stuck", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { kannel, resume } = waiting(Infinity);
    for (let i = 0; i < 4; i++) {
      kannel.unlock();
      await vi.advanceTimersByTimeAsync(2000);
    }
    expect(resume).toHaveBeenCalledTimes(4);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("karplus-strong string", () => {
  const data = renderString(440, SAMPLE_RATE, { damp: 0.997, bright: 0.55 }, seeded());
  const peak = (from: number, to: number) =>
    data.slice(from, to).reduce((m, v) => Math.max(m, Math.abs(v)), 0);

  it("fills 2.2 seconds with sound normalised to a peak of 1", () => {
    expect(data).toHaveLength(Math.floor(SAMPLE_RATE * 2.2));
    expect(peak(0, data.length)).toBeCloseTo(1, 5);
  });

  it("decays as the string rings out, at the requested pitch", () => {
    expect(peak(data.length - 200, data.length)).toBeLessThan(peak(0, 200));
    expect(detectPitch(data, [220, 330, 440, 587.33])).toBe(440);
  });

  // A whole-sample delay line is off by a few cents; at 44.1 kHz every note
  // of the scale stays within a quarter of a semitone (measured max 22).
  it.each([WRONG_NOTE, ...SCALE])("tunes %f Hz within 25 cents at 44.1 kHz", (freq) => {
    const rate = 44_100;
    const string = renderString(freq, rate, { damp: 0.997, bright: 0.5 }, seeded());
    expect(Math.abs(1200 * Math.log2(measuredPitch(string, rate, freq) / freq))).toBeLessThan(25);
  });
});

/** Autocorrelation peak near the expected period, refined by a parabola. */
function measuredPitch(data: Float32Array, rate: number, expected: number): number {
  const at = (lag: number) => {
    let sum = 0;
    for (let i = 2000; i < 10_192; i++) sum += (data[i] ?? 0) * (data[i + lag] ?? 0);
    return sum;
  };
  const lo = Math.floor((rate / expected) * 0.8);
  const hi = Math.ceil((rate / expected) * 1.25);
  let best = lo;
  for (let lag = lo; lag <= hi; lag++) if (at(lag) > at(best)) best = lag;
  const [a, b, c] = [at(best - 1), at(best), at(best + 1)];
  return rate / (best + (a - c) / (2 * (a - 2 * b + c)));
}
