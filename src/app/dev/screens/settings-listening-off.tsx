"use client";

import { SettingsPage } from "@/components/settings/settings-page";

const noop = () => undefined;

/** Settings as a learner who can't listen sees it: the "Listening exercises" switch off. */
export function SettingsListeningOff() {
  return (
    <SettingsPage
      sounds
      onSoundsChange={noop}
      autoPlay={false}
      onAutoPlayChange={noop}
      vibration
      onVibrationChange={noop}
      listening={false}
      onListeningChange={noop}
      theme="system"
      onThemeChange={noop}
      account={{ kind: "guest" }}
      onLogOut={noop}
      saveHref="#"
      onDownloadData={noop}
      onDeleteAccount={noop}
      backHref="#"
      privacyHref="#"
      impressumHref="#"
      version="0.1 (dev)"
    />
  );
}
