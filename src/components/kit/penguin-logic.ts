// Pure rules for the living penguin (round 6). Time and randomness come in as
// arguments so nothing here touches a clock or Math.random.

export interface Point {
  x: number;
  y: number;
}

export interface PointerState extends Point {
  /** Time of the last pointer move, ms. */
  at: number;
}

/** Furthest a pupil moves, in viewBox units (of 100). */
export const MAX_PUPIL_OFFSET = 2.4;
const GLANCE_MS = 600;
const POINTER_FRESH_MS = 3000;
/** How far outside the viewport the pointer still counts as near the screen, px. */
const NEAR_MARGIN = 160;
export const BLINK_MS = 130;
export const DOUBLE_BLINK_GAP_MS = 260;
export const DOUBLE_BLINK_MS = 110;
const TAP_WINDOW_MS = 1600;
const TAPS_FOR_DROP = 5;

export interface IdleState {
  offset: Point;
  /** When to pick the next idle glance, ms. */
  next: number;
}

export interface TargetInput {
  /** A glance the app asked for. `point` is read only while the glance is fresh. */
  glance: { at: number; point: () => Point } | null;
  /** Set while the answer box has focus. Returns the end of the typed text. */
  caret: (() => Point) | null;
  pointer: PointerState | null;
  viewport: { width: number; height: number };
  idle: Point;
}

export type Target =
  { source: "glance" | "caret" | "pointer"; point: Point } | { source: "idle"; offset: Point };

function isNear(p: Point, viewport: { width: number; height: number }): boolean {
  return (
    p.x > -NEAR_MARGIN &&
    p.x < viewport.width + NEAR_MARGIN &&
    p.y > -NEAR_MARGIN &&
    p.y < viewport.height + NEAR_MARGIN
  );
}

/**
 * First match wins: a glance younger than 600 ms, the caret while the answer box
 * has focus, the pointer if it moved in the last 3 s and is near the screen, else idle.
 */
export function pickTarget(input: TargetInput, now: number): Target {
  const { glance, caret, pointer, viewport, idle } = input;
  if (glance && now - glance.at < GLANCE_MS) return { source: "glance", point: glance.point() };
  if (caret) return { source: "caret", point: caret() };
  if (pointer && now - pointer.at < POINTER_FRESH_MS && isNear(pointer, viewport)) {
    return { source: "pointer", point: pointer };
  }
  return { source: "idle", offset: idle };
}

/**
 * Pupil shift in viewBox units for a target point. `eye` is the point between the
 * eyes on screen, `width` the rendered penguin width. The pupils move less when the
 * target is close, and up to 2.4 units when it is a penguin-width and a bit away.
 */
export function pupilOffset(target: Point, eye: Point, width: number): Point {
  const vx = target.x - eye.x;
  const vy = target.y - eye.y;
  const d = Math.hypot(vx, vy) || 1;
  const m = Math.min(1, d / (Math.max(width, 1) * 1.2)) * MAX_PUPIL_OFFSET;
  return { x: (vx / d) * m, y: (vy / d) * m * 0.8 };
}

/** A new idle glance once the old one has run out: half the time straight ahead. */
export function nextIdle(state: IdleState, now: number, random: () => number): IdleState {
  if (now <= state.next) return state;
  const offset =
    random() < 0.5 ? { x: 0, y: 0 } : { x: (random() * 2 - 1) * 2, y: (random() * 2 - 1) * 1.2 };
  return { offset, next: now + 1500 + random() * 3000 };
}

/** Wait before the next blink chance, 1.8 to 4.2 s. */
export function nextBlinkDelay(random: () => number): number {
  return 1800 + random() * 2400;
}

/** At each chance: blink with 45%, and one blink in five is a double. */
export function planBlink(random: () => number): { blink: boolean; double: boolean } {
  if (random() >= 0.45) return { blink: false, double: false };
  return { blink: true, double: random() < 0.2 };
}

/** Keep taps inside the 1.6 s window; five of them means the flower drops. */
export function registerTap(
  taps: readonly number[],
  now: number,
): { taps: number[]; drop: boolean } {
  const recent = taps.filter((t) => now - t < TAP_WINDOW_MS);
  recent.push(now);
  if (recent.length >= TAPS_FOR_DROP) return { taps: [], drop: true };
  return { taps: recent, drop: false };
}
