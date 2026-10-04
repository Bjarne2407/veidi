// Device settings (sounds, auto-play, vibration, listening, theme): kept in localStorage,
// not in the account, because they belong to this phone. Storage can be blocked
// (private mode) or hold junk; either way we fall back to the defaults and never throw.
import { z } from "zod";

const deviceSettingsSchema = z.object({
  sounds: z.boolean(),
  autoPlay: z.boolean(),
  vibration: z.boolean(),
  // Missing in settings saved before this existed: reads as on.
  listening: z.boolean().default(true),
  theme: z.enum(["system", "light", "dark"]),
});

export type DeviceSettings = z.infer<typeof deviceSettingsSchema>;

/** Sounds on (spec, round 6), everything else as a fresh install: audio and buzz on, theme follows the phone. */
export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  sounds: true,
  autoPlay: true,
  vibration: true,
  listening: true,
  theme: "system",
};

/** Versioned, so a later shape can move to `.v2` without reading old data wrongly. */
export const DEVICE_SETTINGS_KEY = "veidi.device-settings.v1";

/** The saved settings, or the defaults when nothing valid is saved or storage is unavailable. */
export function readDeviceSettings(): DeviceSettings {
  try {
    const raw = localStorage.getItem(DEVICE_SETTINGS_KEY);
    if (raw === null) return DEFAULT_DEVICE_SETTINGS;
    const parsed = deviceSettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_DEVICE_SETTINGS;
  } catch (error) {
    // Blocked storage or broken JSON: log why, then run on the defaults.
    console.warn("Could not read device settings", error);
    return DEFAULT_DEVICE_SETTINGS;
  }
}

/** Saves the settings. Blocked storage is fine: the choice still holds until the page closes. */
export function writeDeviceSettings(settings: DeviceSettings): void {
  try {
    localStorage.setItem(DEVICE_SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn("Could not save device settings", error);
  }
}

/** "system" leaves `data-theme` off so `prefers-color-scheme` decides (globals.css). */
export function applyTheme(theme: DeviceSettings["theme"], root: HTMLElement): void {
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}
