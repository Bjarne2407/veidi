"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { authClient } from "@/client/auth-client";
import { clearLocalData, prepareLogOut, strictJson } from "@/client/local-data";
import { useDeviceSettings } from "@/client/use-device-settings";
import { LOG_OUT_COPY } from "@/components/save-progress/copy";
import { DeleteAccountDialog } from "@/components/save-progress/delete-account-dialog";
import { LogOutDialog } from "@/components/save-progress/log-out-dialog";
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

const SIGN_OUT_LIMIT_MS = 10_000;
const SESSION_LIMIT_MS = 5000;
const DELETE_WAIT_MS = 1000;

const LIMIT = Symbol("limit");

/** The promise's value, or LIMIT once `ms` pass first (a rejection counts as LIMIT too). */
function within<T>(promise: Promise<T>, ms: number): Promise<T | typeof LIMIT> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<typeof LIMIT>((resolve) => {
    timer = setTimeout(() => {
      resolve(LIMIT);
    }, ms);
  });
  const settled = promise.then(
    (value): T | typeof LIMIT => value,
    (): typeof LIMIT => LIMIT,
  );
  return Promise.race([settled, limit]).finally(() => {
    clearTimeout(timer);
  });
}

function isSignOutBody(result: unknown): boolean {
  if (typeof result !== "object" || result === null) return false;
  if (!("error" in result) || result.error !== null || !("data" in result)) return false;
  const { data } = result;
  return typeof data === "object" && data !== null && "success" in data && data.success === true;
}

/** Better Auth's sign-out body, `{ success: true }`, with no error: nothing weaker counts. */
async function signOutDone(): Promise<boolean> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      // Resolve first so the limit wins; the aborted request's late result is ignored.
      resolve(false);
      controller.abort();
    }, SIGN_OUT_LIMIT_MS);
  });
  const attempt = (async () => {
    return isSignOutBody(await authClient.signOut({ fetchOptions: { signal: controller.signal } }));
  })().catch(() => false);
  try {
    return await Promise.race([attempt, limit]);
  } finally {
    clearTimeout(timer);
  }
}

function isOtherUser(data: unknown, userId: string): boolean {
  if (data === null) return true;
  if (typeof data !== "object" || !("user" in data)) return false;
  const user = data.user;
  if (typeof user !== "object" || user === null || !("id" in user)) return false;
  return typeof user.id === "string" && user.id !== "" && user.id !== userId;
}

/** Signed out after all: the session check answered cleanly with no session, or another user's. */
async function signedOutAfterAll(userId: string): Promise<boolean> {
  const result: unknown = await within(
    (async () => authClient.getSession({ fetchOptions: { jsonParser: strictJson } }))(),
    SESSION_LIMIT_MS,
  );
  if (typeof result !== "object" || result === null) return false;
  if (!("error" in result) || result.error !== null || !("data" in result)) return false;
  return isOtherUser(result.data, userId);
}

// Once per module: leaving Settings and coming back mounts a fresh entry, so a ref per entry
// would not stop a second clear. The page reload at the end of the success path resets it.
let clearedOnce = false;

async function clearAndReload(userId: string): Promise<void> {
  if (clearedOnce) return;
  clearedOnce = true;
  const result = await clearLocalData(userId);
  if (!result.rowsCleared) await within(result.deleteDone, DELETE_WAIT_MS);
  window.location.replace("/");
}

/**
 * Signs out, then clears this device and reloads. Module-level on purpose: after `signOut`
 * resolves the screen may unmount (the session goes null) and this still runs to its reload.
 * True when signed out; false when that could not be shown (nothing is cleared then).
 */
async function logOutAndClear(userId: string): Promise<boolean> {
  const done = (await signOutDone()) || (await signedOutAfterAll(userId));
  if (!done) return false;
  await clearAndReload(userId);
  return true;
}

function useLogOut(userId: string) {
  const runningRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<number | undefined>(undefined);
  const [offline, setOffline] = useState(false);

  // The guard is released when this returns, after the session check answered or hit its limit.
  const run = async (): Promise<boolean> => {
    try {
      const done = await logOutAndClear(userId);
      if (!done) setOffline(true);
      return done;
    } finally {
      runningRef.current = false;
    }
  };

  const onLogOut = () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setOffline(false);
    void prepareLogOut(userId).then(({ unsent }) => {
      if (unsent === "unreachable") {
        runningRef.current = false;
        setOffline(true);
        return;
      }
      if (unsent !== "unknown" && unsent.total === 0) {
        void run();
        return;
      }
      setAnswers(unsent === "unknown" ? undefined : unsent.answers);
      setOpen(true);
    });
  };

  const onClose = () => {
    runningRef.current = false;
    setOpen(false);
  };

  return { onLogOut, offline, dialog: { open, onClose, answers, onConfirm: run } };
}

/**
 * Pinned to the bottom edge while the page scrolls, and in flow after it, so at the end of
 * the page it covers nothing. SettingsPage has no slot for a message.
 */
function OfflineNotice() {
  return (
    <p
      role="alert"
      className="bg-paper-2 text-wrong sticky bottom-0 m-0 px-4 py-3 text-center text-sm"
    >
      {LOG_OUT_COPY.offline}
    </p>
  );
}

interface SettingsScreenProps {
  userId: string;
  account: { kind: "saved"; email: string } | { kind: "guest" };
}

function SettingsScreen({ userId, account }: SettingsScreenProps) {
  const { minutes, setMinutes } = useMinutes();
  const { settings, update } = useDeviceSettings();
  const remove = useDeleteAccount(userId);
  const logOut = useLogOut(userId);
  const theme = settings.theme === "system" ? undefined : settings.theme;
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
        onLogOut={logOut.onLogOut}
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
      {logOut.offline ? <OfflineNotice /> : null}
      <LogOutDialog {...logOut.dialog} theme={theme} />
      <DeleteAccountDialog
        open={remove.open}
        onOpenChange={remove.setOpen}
        onConfirm={remove.onConfirm}
        theme={theme}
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
  return <SettingsScreen userId={data.user.id} account={account} />;
}
