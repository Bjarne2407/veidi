import { describe, expect, it } from "vitest";

import { keyboardOffset } from "./keyboard-offset";

describe("keyboardOffset", () => {
  it("is the part of the layout the keyboard covers", () => {
    expect(keyboardOffset({ layoutHeight: 800, visualHeight: 500, offsetTop: 0 })).toBe(300);
  });

  it("is zero with no keyboard", () => {
    expect(keyboardOffset({ layoutHeight: 800, visualHeight: 800, offsetTop: 0 })).toBe(0);
  });

  it("is zero when the layout already shrank with the keyboard", () => {
    expect(keyboardOffset({ layoutHeight: 500, visualHeight: 500, offsetTop: 0 })).toBe(0);
  });

  it("leaves out the part the page is scrolled past", () => {
    expect(keyboardOffset({ layoutHeight: 800, visualHeight: 500, offsetTop: 120 })).toBe(180);
  });

  it("never goes negative when the page is zoomed in", () => {
    expect(keyboardOffset({ layoutHeight: 800, visualHeight: 900, offsetTop: 0 })).toBe(0);
  });

  it("rounds fractional pixels", () => {
    expect(keyboardOffset({ layoutHeight: 800, visualHeight: 499.6, offsetTop: 0 })).toBe(300);
  });
});
