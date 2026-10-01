"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { authClient } from "@/client/auth-client";
import { useDeviceSettings } from "@/client/use-device-settings";
import { DeleteAccountDialog } from "@/components/save-progress/delete-account-dialog";
import { useDeleteAccount } from "@/components/save-progress/use-delete-account";
import { LoadingSkeleton } from "@/components/settings/loading-skeleton";
import { SettingsPage } from "@/components/settings/settings-page";

import { useMinutes } from "../_learner/use-minutes";
import { appVersion } from "./app-version";

function BackHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}

interface SettingsScreenProps {
  account: { kind: "saved"; email: string } | { kind: "guest" };
}

function SettingsScreen({ account }: SettingsScreenProps) {
  const router = useRouter();
  const { minutes, setMinutes } = useMinutes();
  const { settings, update } = useDeviceSettings();
  const remove = useDeleteAccount();
  return (
    <>
      <SettingsPage
        minutes={minutes}
        onMinutesChange={setMinutes}
        sounds={settings.sounds}
        onSoundsChange={(sounds) => {
          update({ sounds });
        }}
        autoPlay={settings.autoPlay}
        onAutoPlayChange={(autoPlay) => {
          update({ autoPlay });
        }}
        vibration={settings.vibration}
        onVibrationChange={(vibration) => {
          update({ vibration });
        }}
        theme={settings.theme}
        onThemeChange={(theme) => {
          update({ theme });
        }}
        account={account}
        onLogOut={() => {
          void authClient.signOut().then(() => {
            router.replace("/");
          });
        }}
        saveHref="/save"
        onDownloadData={() => {
          // The response is an attachment, so the page stays where it is.
          const link = document.createElement("a");
          link.href = "/api/export";
          link.click();
        }}
        onDeleteAccount={() => {
          remove.setOpen(true);
        }}
        backHref="/"
        privacyHref="/privacy"
        impressumHref="/impressum"
        version={appVersion()}
      />
      <DeleteAccountDialog
        open={remove.open}
        onOpenChange={remove.setOpen}
        onConfirm={remove.onConfirm}
        theme={settings.theme === "system" ? undefined : settings.theme}
      />
    </>
  );
}

/** The settings route: nobody signed in goes home, a guest can save, a saved account can log out. */
export function SettingsEntry() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <LoadingSkeleton />;
  if (!data) return <BackHome />;
  const account =
    data.user.isAnonymous === true
      ? { kind: "guest" as const }
      : { kind: "saved" as const, email: data.user.email };
  return <SettingsScreen account={account} />;
}
