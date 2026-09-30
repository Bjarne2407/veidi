interface ViewportSizes {
  /** Height of the layout viewport (`window.innerHeight`). */
  layoutHeight: number;
  /** `visualViewport.height`. */
  visualHeight: number;
  /** `visualViewport.offsetTop`: how far the visible area is scrolled down the layout viewport. */
  offsetTop: number;
}

/**
 * How much of the layout viewport's bottom the on-screen keyboard covers, in px. Zero when the
 * layout already resized with the keyboard (`interactiveWidget: "resizes-content"`), so it never
 * counts the keyboard twice. Rounded, and never negative (pinch-zoom makes the visual side larger).
 */
export function keyboardOffset({ layoutHeight, visualHeight, offsetTop }: ViewportSizes): number {
  return Math.max(0, Math.round(layoutHeight - visualHeight - offsetTop));
}
