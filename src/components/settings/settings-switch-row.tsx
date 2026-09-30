import { Switch } from "@/components/kit/switch";

export interface SettingsSwitchRowProps {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** A settings row with a switch. Controlled. */
export function SettingsSwitchRow({ label, hint, checked, onChange }: SettingsSwitchRowProps) {
  return (
    <div className="min-h-14 px-4 py-3">
      <Switch label={label} checked={checked} onChange={onChange}>
        <span className="text-left font-semibold">
          {label}
          <small className="text-ink-2 block text-xs font-normal">{hint}</small>
        </span>
      </Switch>
    </div>
  );
}
