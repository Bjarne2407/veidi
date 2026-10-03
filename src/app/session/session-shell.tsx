"use client";

import type { ReactNode } from "react";

/**
 * The session's frame: a fixed, scrolling area covering the screen. The layout viewport shrinks
 * with the on-screen keyboard (see `interactiveWidget` in the root layout), so the shell scrolls.
 */
export function SessionShell({
  children,
  onGesture,
}: {
  children: ReactNode;
  /** Any tap or key inside: browsers only start audio from a user gesture. */
  onGesture?: () => void;
}) {
  return (
    <div
      onPointerDownCapture={onGesture}
      onPointerUpCapture={onGesture}
      onClickCapture={onGesture}
      onKeyDownCapture={onGesture}
      className="bg-paper text-ink fixed inset-0 overflow-y-auto"
    >
      {children}
    </div>
  );
}
