// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  applyTheme,
  DEFAULT_DEVICE_SETTINGS,
  DEVICE_SETTINGS_KEY,
  readDeviceSettings,
  writeDeviceSettings,
} from "./device-settings";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("device settings", () => {
  it("has sounds, auto-play, vibration and listening on and follows the system theme by default", () => {
    expect(readDeviceSettings()).toEqual({
      sounds: true,
      autoPlay: true,
      vibration: true,
      listening: true,
      theme: "system",
    });
  });

  it("reads back what was written", () => {
    const saved = {
      sounds: false,
      autoPlay: false,
      vibration: false,
      listening: false,
      theme: "dark",
    } as const;
    writeDeviceSettings(saved);
    expect(readDeviceSettings()).toEqual(saved);
    expect(localStorage.getItem(DEVICE_SETTINGS_KEY)).not.toBeNull();
  });

  it("reads settings saved without the listening field as listening on", () => {
    localStorage.setItem(
      DEVICE_SETTINGS_KEY,
      JSON.stringify({ sounds: false, autoPlay: true, vibration: true, theme: "dark" }),
    );
    expect(readDeviceSettings()).toEqual({
      sounds: false,
      autoPlay: true,
      vibration: true,
      listening: true,
      theme: "dark",
    });
  });

  it("falls back to the defaults on invalid JSON", () => {
    localStorage.setItem(DEVICE_SETTINGS_KEY, "{nope");
    expect(readDeviceSettings()).toEqual(DEFAULT_DEVICE_SETTINGS);
  });

  it("falls back to the defaults when the saved shape is wrong", () => {
    localStorage.setItem(DEVICE_SETTINGS_KEY, JSON.stringify({ sounds: "yes", theme: "pink" }));
    expect(readDeviceSettings()).toEqual(DEFAULT_DEVICE_SETTINGS);
  });

  it("does not throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(readDeviceSettings()).toEqual(DEFAULT_DEVICE_SETTINGS);
    expect(() => {
      writeDeviceSettings(DEFAULT_DEVICE_SETTINGS);
    }).not.toThrow();
  });

  it("sets data-theme for light and dark and removes it for system", () => {
    const root = document.createElement("html");
    applyTheme("dark", root);
    expect(root.getAttribute("data-theme")).toBe("dark");
    applyTheme("light", root);
    expect(root.getAttribute("data-theme")).toBe("light");
    applyTheme("system", root);
    expect(root.hasAttribute("data-theme")).toBe(false);
  });
});
