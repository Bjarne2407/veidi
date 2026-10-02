import { CreditAndDisclaimer } from "@/components/footer/credit-and-disclaimer";
import type { Minutes } from "@/components/home/minutes-picker";
import { ReportRow } from "@/components/settings/report-row";
import { SessionsGroup } from "@/components/settings/sessions-group";
import { SettingsGroup } from "@/components/settings/settings-group";
import { SettingsRow } from "@/components/settings/settings-row";
import { SettingsTapRow } from "@/components/settings/settings-tap-row";
import { SettingsTopBar } from "@/components/settings/settings-top-bar";
import { type Theme, ThemePicker } from "@/components/settings/theme-picker";

type SettingsAccount = { kind: "saved"; email: string } | { kind: "guest" };

export interface SettingsPageProps {
  minutes: Minutes;
  onMinutesChange: (minutes: Minutes) => void;
  sounds: boolean;
  onSoundsChange: (on: boolean) => void;
  autoPlay: boolean;
  onAutoPlayChange: (on: boolean) => void;
  vibration: boolean;
  onVibrationChange: (on: boolean) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  account: SettingsAccount;
  onLogOut: () => void;
  saveHref: string;
  onDownloadData: () => void;
  onDeleteAccount: () => void;
  backHref: string;
  privacyHref: string;
  impressumHref: string;
  /** e.g. "0.1 (a1b2c3d)". */
  version: string;
  /** Shown right under Log out when logging out failed. */
  logOutError?: string | undefined;
}

// One module-level function: an inline arrow would be called again on every render.
// React calls it with null when the line unmounts.
function scrollIntoViewNearest(node: HTMLParagraphElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}

function AccountRows({
  account,
  onLogOut,
  logOutError,
  saveHref,
}: Pick<SettingsPageProps, "account" | "onLogOut" | "logOutError" | "saveHref">) {
  if (account.kind === "guest")
    return <SettingsTapRow label="Save your progress" href={saveHref} />;
  return (
    <>
      <SettingsRow label="Email" hint={account.email} />
      {/* One wrapper, so the panel's rule stays above Log out and none lands above the line. */}
      <div>
        <SettingsTapRow label="Log out" onClick={onLogOut} />
        {logOutError ? (
          <p
            ref={scrollIntoViewNearest}
            role="alert"
            className="text-wrong m-0 scroll-mb-4 px-4 pb-3 text-sm"
          >
            {logOutError}
          </p>
        ) : null}
      </div>
    </>
  );
}

/** Round 5 settings. Controlled: the caller owns and persists every value. */
export function SettingsPage(props: SettingsPageProps) {
  const { account } = props;
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <SettingsTopBar backHref={props.backHref} />
      <main className="mx-auto grid w-full max-w-(--w-exercise) gap-2 px-4 pt-2 pb-8 text-left md:pt-4">
        <SessionsGroup
          minutes={props.minutes}
          onMinutesChange={props.onMinutesChange}
          sounds={props.sounds}
          onSoundsChange={props.onSoundsChange}
          autoPlay={props.autoPlay}
          onAutoPlayChange={props.onAutoPlayChange}
          vibration={props.vibration}
          onVibrationChange={props.onVibrationChange}
        />
        <SettingsGroup title="Look">
          <div className="flex flex-col items-stretch gap-3 px-4 py-3">
            <span className="font-semibold">Theme</span>
            <ThemePicker value={props.theme} onChange={props.onThemeChange} />
          </div>
        </SettingsGroup>
        <SettingsGroup title="Account">
          <AccountRows
            account={account}
            onLogOut={props.onLogOut}
            logOutError={props.logOutError}
            saveHref={props.saveHref}
          />
        </SettingsGroup>
        <SettingsGroup title="Your data">
          <SettingsTapRow
            label="Download my data"
            hint="Everything you answered, as a file"
            icon="download"
            onClick={props.onDownloadData}
          />
          <SettingsTapRow
            label="Delete my account"
            hint="Removes all progress right away"
            danger
            onClick={props.onDeleteAccount}
          />
        </SettingsGroup>
        <SettingsGroup title="About">
          <ReportRow />
          <SettingsTapRow label="Privacy" href={props.privacyHref} />
          <SettingsTapRow label="Impressum" href={props.impressumHref} />
        </SettingsGroup>
        <p className="text-ink-3 m-0 mt-2 text-xs">
          Veidi {props.version}. <CreditAndDisclaimer />
        </p>
      </main>
    </div>
  );
}
