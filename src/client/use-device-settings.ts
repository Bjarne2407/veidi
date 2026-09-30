"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  applyTheme,
  DEFAULT_DEVICE_SETTINGS,
  type DeviceSettings,
  readDeviceSettings,
  writeDeviceSettings,
} from "@/client/device-settings";
import { setSoundEnabled } from "@/client/sound";

// One shared value so the settings page and the session see the same thing at once.
let current: DeviceSettings | undefined;
const listeners = new Set<() => void>();

/** The settings as of now, for code outside React (the vibration check). */
export function deviceSettings(): DeviceSettings {
  current ??= readDeviceSettings();
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update(patch: Partial<DeviceSettings>): void {
  current = { ...deviceSettings(), ...patch };
  writeDeviceSettings(current);
  for (const listener of listeners) listener();
}

export interface UseDeviceSettings {
  settings: DeviceSettings;
  update: (patch: Partial<DeviceSettings>) => void;
}

/**
 * The device settings, defaults on the server and on first paint. Sounds and theme
 * are pushed out to the audio module and to `<html>` (outside systems, so an effect).
 */
export function useDeviceSettings(): UseDeviceSettings {
  const settings = useSyncExternalStore(subscribe, deviceSettings, () => DEFAULT_DEVICE_SETTINGS);
  useEffect(() => {
    setSoundEnabled(settings.sounds);
    applyTheme(settings.theme, document.documentElement);
  }, [settings.sounds, settings.theme]);
  return { settings, update };
}
