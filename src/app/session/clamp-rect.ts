import type { FlightRect } from "@/components/summary/bud-flight";

const within = (value: number, size: number, room: number) =>
  Math.min(Math.max(value, 0), Math.max(0, room - size));

/** Pulls a rect into the viewport, so a bud that scrolled away starts from the nearest edge. */
export function clampRect(
  rect: FlightRect,
  viewport: { width: number; height: number },
): FlightRect {
  return {
    ...rect,
    left: within(rect.left, rect.width, viewport.width),
    top: within(rect.top, rect.height, viewport.height),
  };
}
