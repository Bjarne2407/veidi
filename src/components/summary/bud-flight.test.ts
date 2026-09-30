import { describe, expect, it } from "vitest";

import { FLIGHT_OPTIONS, flightDelta, flightKeyframes } from "./bud-flight";

describe("flightKeyframes", () => {
  it("lifts and swells at 45 percent, then lands at the flower", () => {
    const [start, mid, end] = flightKeyframes(200, 400, 2);
    expect(start?.transform).toBe("translate(0px, 0px) scale(1) rotate(0deg)");
    expect(mid?.offset).toBe(0.45);
    expect(mid?.transform).toBe("translate(90px, 90px) scale(2.4) rotate(120deg)");
    expect(end?.transform).toBe("translate(200px, 400px) scale(1.2) rotate(260deg)");
    expect(end?.opacity).toBe(0.2);
  });

  it("uses the round 6 timing", () => {
    expect(FLIGHT_OPTIONS).toEqual({
      duration: 1100,
      delay: 350,
      easing: "cubic-bezier(.45,0,.2,1)",
      fill: "both",
    });
  });
});

describe("flightDelta", () => {
  it("runs centre to centre and scales by width", () => {
    const from = { left: 0, top: 0, width: 34, height: 34 };
    const to = { left: 100, top: 200, width: 68, height: 68 };
    expect(flightDelta(from, to)).toEqual({ dx: 117, dy: 217, s: 2 });
  });

  it("keeps scale 1 when the start has no width", () => {
    const from = { left: 0, top: 0, width: 0, height: 0 };
    expect(flightDelta(from, { left: 0, top: 0, width: 50, height: 50 }).s).toBe(1);
  });
});
