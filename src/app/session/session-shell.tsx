"use client";

import { type ReactNode, useRef } from "react";

import { useKeyboardOffset } from "./use-keyboard-offset";

/**
 * The session's frame: a fixed, scrolling area whose bottom edge rides above the on-screen
 * keyboard (`--kb-offset`, see use-keyboard-offset), so the letter bar and Check stay in view.
 */
export function SessionShell({
  children,
  onGesture,
}: {
  children: ReactNode;
  /** Any tap or key inside: browsers only start audio from a user gesture. */
  onGesture?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useKeyboardOffset(ref);
  return (
    <div
      ref={ref}
      onPointerDownCapture={onGesture}
      onPointerUpCapture={onGesture}
      onClickCapture={onGesture}
      onKeyDownCapture={onGesture}
      className="bg-paper text-ink fixed inset-x-0 top-0 overflow-y-auto bottom-[var(--kb-offset,0px)]"
    >
      {children}
    </div>
  );
}
