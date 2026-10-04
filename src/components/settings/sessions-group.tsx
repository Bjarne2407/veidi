import { SettingsGroup } from "@/components/settings/settings-group";
import { SettingsSwitchRow } from "@/components/settings/settings-switch-row";

export interface SessionsGroupProps {
  sounds: boolean;
  onSoundsChange: (on: boolean) => void;
  autoPlay: boolean;
  onAutoPlayChange: (on: boolean) => void;
  vibration: boolean;
  onVibrationChange: (on: boolean) => void;
  listening: boolean;
  onListeningChange: (on: boolean) => void;
}

/** The "Sessions" group: the four switches. */
export function SessionsGroup(props: SessionsGroupProps) {
  return (
    <SettingsGroup title="Sessions">
      <SettingsSwitchRow
        label="Sounds"
        hint="A soft chime for right answers"
        checked={props.sounds}
        onChange={props.onSoundsChange}
      />
      <SettingsSwitchRow
        label="Play phrases automatically"
        hint="When a new phrase appears"
        checked={props.autoPlay}
        onChange={props.onAutoPlayChange}
      />
      <SettingsSwitchRow
        label="Vibration"
        hint="On Android phones"
        checked={props.vibration}
        onChange={props.onVibrationChange}
      />
      <SettingsSwitchRow
        label="Listening exercises"
        hint="Off when you can't play sound"
        checked={props.listening}
        onChange={props.onListeningChange}
      />
    </SettingsGroup>
  );
}
