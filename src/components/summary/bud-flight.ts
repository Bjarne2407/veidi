export interface FlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Round 6 `finish()`: 1100 ms after a 350 ms wait, easing out of the start and into the flower. */
export const FLIGHT_OPTIONS = {
  duration: 1100,
  delay: 350,
  easing: "cubic-bezier(.45,0,.2,1)",
  fill: "both",
} as const satisfies KeyframeAnimationOptions;

/** Centre to centre distance and the size ratio between the two boxes. */
export function flightDelta(from: FlightRect, to: FlightRect) {
  return {
    dx: to.left + to.width / 2 - (from.left + from.width / 2),
    dy: to.top + to.height / 2 - (from.top + from.height / 2),
    s: from.width > 0 ? to.width / from.width : 1,
  };
}

/** The bud lifts, swells and spins on the way up, then shrinks into the flower. */
export function flightKeyframes(dx: number, dy: number, s: number): Keyframe[] {
  return [
    { transform: "translate(0px, 0px) scale(1) rotate(0deg)", opacity: 1 },
    {
      transform: `translate(${String(dx * 0.45)}px, ${String(dy * 0.45 - 90)}px) scale(2.4) rotate(120deg)`,
      opacity: 1,
      offset: 0.45,
    },
    {
      transform: `translate(${String(dx)}px, ${String(dy)}px) scale(${String(s * 0.6)}) rotate(260deg)`,
      opacity: 0.2,
    },
  ];
}
