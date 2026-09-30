import { describe, expect, it } from "vitest";

import {
  MAX_PUPIL_OFFSET,
  nextBlinkDelay,
  nextIdle,
  pickTarget,
  planBlink,
  pupilOffset,
  registerTap,
  type TargetInput,
} from "./penguin-logic";

const viewport = { width: 400, height: 800 };
const base: TargetInput = {
  glance: null,
  caret: null,
  pointer: null,
  viewport,
  idle: { x: 1, y: 0.5 },
};
const glance = (at: number) => ({ at, point: () => ({ x: 10, y: 10 }) });
const caret = () => ({ x: 20, y: 20 });
const pointer = (at: number, x = 30, y = 30) => ({ x, y, at });

describe("pickTarget", () => {
  it("prefers a fresh glance over the caret and the pointer", () => {
    const t = pickTarget({ ...base, glance: glance(900), caret, pointer: pointer(900) }, 1000);
    expect(t).toEqual({ source: "glance", point: { x: 10, y: 10 } });
  });

  it("drops a glance after 600 ms and falls to the caret", () => {
    const input = { ...base, glance: glance(0), caret, pointer: pointer(0) };
    expect(pickTarget(input, 599).source).toBe("glance");
    expect(pickTarget(input, 600)).toEqual({ source: "caret", point: { x: 20, y: 20 } });
  });

  it("prefers the caret over the pointer", () => {
    expect(pickTarget({ ...base, caret, pointer: pointer(1000) }, 1000).source).toBe("caret");
  });

  it("follows a pointer that moved in the last 3 s", () => {
    const input = { ...base, pointer: pointer(0) };
    expect(pickTarget(input, 2999)).toEqual({ source: "pointer", point: pointer(0) });
  });

  it("falls to idle when the pointer is 3 s old", () => {
    const t = pickTarget({ ...base, pointer: pointer(0) }, 3000);
    expect(t).toEqual({ source: "idle", offset: { x: 1, y: 0.5 } });
  });

  it("ignores a pointer more than 160 px outside the screen", () => {
    const far = pointer(1000, 400 + 161, 100);
    expect(pickTarget({ ...base, pointer: far }, 1000).source).toBe("idle");
    const near = pointer(1000, 400 + 159, 100);
    expect(pickTarget({ ...base, pointer: near }, 1000).source).toBe("pointer");
  });

  it("does not read the glance point once the glance is stale", () => {
    let reads = 0;
    const stale = {
      at: 0,
      point: () => {
        reads++;
        return { x: 0, y: 0 };
      },
    };
    pickTarget({ ...base, glance: stale }, 5000);
    expect(reads).toBe(0);
  });
});

describe("pupilOffset", () => {
  const eye = { x: 100, y: 100 };

  it("caps the shift at 2.4 units towards a far target", () => {
    const o = pupilOffset({ x: 1100, y: 100 }, eye, 100);
    expect(o.x).toBeCloseTo(MAX_PUPIL_OFFSET);
    expect(o.y).toBeCloseTo(0);
  });

  it("shifts less for a near target and flattens the vertical", () => {
    const near = pupilOffset({ x: 130, y: 100 }, eye, 100);
    expect(near.x).toBeCloseTo((30 / 120) * MAX_PUPIL_OFFSET);
    const down = pupilOffset({ x: 100, y: 1100 }, eye, 100);
    expect(down.y).toBeCloseTo(MAX_PUPIL_OFFSET * 0.8);
  });

  it("stays put when the target is on the eyes", () => {
    expect(pupilOffset(eye, eye, 100)).toEqual({ x: 0, y: 0 });
  });
});

describe("nextIdle", () => {
  const state = { offset: { x: 0, y: 0 }, next: 1000 };

  it("keeps the current glance until it is due", () => {
    expect(nextIdle(state, 1000, () => 0.9)).toBe(state);
  });

  it("looks straight ahead half the time, waiting 1.5 s or more", () => {
    expect(nextIdle(state, 2000, () => 0.2)).toEqual({
      offset: { x: 0, y: 0 },
      next: 2000 + 1500 + 600,
    });
  });

  it("otherwise looks a little aside, waiting at most 4.5 s", () => {
    const next = nextIdle(state, 2000, () => 0.999);
    expect(next.offset.x).toBeCloseTo(1.996);
    expect(next.offset.y).toBeCloseTo(1.1976);
    expect(next.next).toBeLessThanOrEqual(2000 + 4500);
  });
});

describe("blink schedule", () => {
  it("waits between 1.8 and 4.2 s", () => {
    expect(nextBlinkDelay(() => 0)).toBe(1800);
    expect(nextBlinkDelay(() => 1)).toBe(4200);
  });

  it("blinks 45% of the time", () => {
    expect(planBlink(() => 0.44).blink).toBe(true);
    expect(planBlink(() => 0.45).blink).toBe(false);
  });

  it("makes one blink in five a double blink", () => {
    const seq = (a: number, b: number) => {
      const values = [a, b];
      return () => values.shift() ?? 0;
    };
    expect(planBlink(seq(0.1, 0.19))).toEqual({ blink: true, double: true });
    expect(planBlink(seq(0.1, 0.2))).toEqual({ blink: true, double: false });
    expect(planBlink(seq(0.9, 0))).toEqual({ blink: false, double: false });
  });
});

describe("registerTap", () => {
  it("drops the flower on the fifth tap inside 1.6 s and starts over", () => {
    let taps: number[] = [];
    for (const now of [0, 300, 600, 900]) {
      const r = registerTap(taps, now);
      expect(r.drop).toBe(false);
      taps = r.taps;
    }
    expect(registerTap(taps, 1200)).toEqual({ taps: [], drop: true });
  });

  it("forgets taps older than 1.6 s", () => {
    let taps: number[] = [];
    for (const now of [0, 500, 1000, 1500, 2000]) {
      const r = registerTap(taps, now);
      expect(r.drop).toBe(false);
      taps = r.taps;
    }
    expect(taps).toEqual([500, 1000, 1500, 2000]);
  });
});
