import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_DEVICE_SETTINGS, DEVICE_SETTINGS_KEY } from "@/client/device-settings";

const started = vi.fn();

class FakeAudioContext {
  state = "running";
  sampleRate = 8000;
  currentTime = 0;
  destination = {};
  resume = () => Promise.resolve();
  createBuffer = (_channels: number, length: number) => ({
    copyToChannel: () => undefined,
    length,
  });
  createBiquadFilter = () => ({ type: "", frequency: { value: 0 }, connect: () => undefined });
  createGain = () => ({ gain: { value: 0 }, connect: () => undefined });
  createBufferSource = () => ({ buffer: null, connect: () => undefined, start: started });
}

// The module keeps the saved value and the kannel keeps its context, so each test loads both fresh.
async function mount(saved: boolean) {
  localStorage.setItem(
    DEVICE_SETTINGS_KEY,
    JSON.stringify({ ...DEFAULT_DEVICE_SETTINGS, sounds: saved }),
  );
  vi.resetModules();
  const { useDeviceSettings } = await import("@/client/use-device-settings");
  const { kannel } = await import("@/client/sound");
  const hook = renderHook(() => useDeviceSettings());
  return { ...hook, kannel };
}

beforeEach(() => {
  started.mockClear();
  vi.stubGlobal("AudioContext", FakeAudioContext);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.querySelectorAll("audio").forEach((clip) => {
    clip.remove();
  });
  localStorage.clear();
});

describe("the Sounds switch", () => {
  it("turns the kannel off when sounds is saved as off", async () => {
    const { kannel } = await mount(false);
    kannel.playAnswer("right");
    expect(started).not.toHaveBeenCalled();
  });

  it("turns the kannel back on when update sets sounds on", async () => {
    const { kannel, result } = await mount(false);
    act(() => {
      result.current.update({ sounds: true });
    });
    kannel.playAnswer("right");
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("leaves the word clips alone when the switch moves", async () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    const muted = vi.spyOn(HTMLMediaElement.prototype, "muted", "set");
    document.body.append(document.createElement("audio"));
    const { result } = await mount(true);
    act(() => {
      result.current.update({ sounds: false });
    });
    act(() => {
      result.current.update({ sounds: true });
    });
    expect(pause).not.toHaveBeenCalled();
    expect(muted).not.toHaveBeenCalled();
  });
});
