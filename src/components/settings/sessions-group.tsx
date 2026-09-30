import { type Minutes, MinutesPicker } from "@/components/home/minutes-picker";
import { SettingsGroup } from "@/components/settings/settings-group";
import { SettingsSwitchRow } from "@/components/settings/settings-switch-row";

export interface SessionsGroupProps {
  minutes: Minutes;
  onMinutesChange: (minutes: Minutes) => void;
  sounds: boolean;
  onSoundsChange: (on: boolean) => void;
  autoPlay: boolean;
  onAutoPlayChange: (on: boolean) => void;
  vibration: boolean;
  onVibrationChange: (on: boolean) => void;
}

/** The "Sessions" group: usual length and the three switches. */
export function SessionsGroup(props: SessionsGroupProps) {
  return (
    <SettingsGroup title="Sessions">
      <div className="flex flex-col items-stretch gap-3 px-4 py-3">
        <MinutesPicker
          label="Usual length"
          value={props.minutes}
          onChange={props.onMinutesChange}
          compact
          className="bg-paper mb-0"
          labelClassName="text-ink mt-0 mb-0 text-base font-semibold"
        />
      </div>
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
    </SettingsGroup>
  );
}
