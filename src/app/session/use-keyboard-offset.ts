"use client";

import { type RefObject, useEffect } from "react";

import { keyboardOffset } from "./keyboard-offset";

/**
 * Keeps `--kb-offset` on the element in step with the on-screen keyboard, so the shell can end
 * above it. It writes a CSS variable, not React state: the keyboard animates and nothing else
 * needs to re-render. Browsers without `visualViewport` keep the 0 fallback.
 */
export function useKeyboardOffset(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = ref.current;
    if (!viewport || !element) return;
    const update = () => {
      const px = keyboardOffset({
        layoutHeight: window.innerHeight,
        visualHeight: viewport.height,
        offsetTop: viewport.offsetTop,
      });
      element.style.setProperty("--kb-offset", `${String(px)}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [ref]);
}
