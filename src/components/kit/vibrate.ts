export type VibrationKind = "correct" | "wrong";

const PATTERNS: Record<VibrationKind, number | number[]> = {
  correct: 12,
  wrong: [20, 60, 20],
};

/**
 * Buzzes on Android. No-op where `navigator.vibrate` is missing (iOS, desktop).
 * The Vibration setting (plan 13) is the caller's check; reduced motion does not
 * switch vibration off.
 */
export function vibrate(kind: VibrationKind): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  navigator.vibrate(PATTERNS[kind]);
}
