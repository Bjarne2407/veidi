"use client";

import { useRef, useState } from "react";

import { authClient } from "@/client/auth-client";
import { clearLocalData, strictJson } from "@/client/local-data";
import { clearProgressStore } from "@/client/progress-store";
import { deleteAccountResponseSchema } from "@/contracts/api";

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

/** Whose session the cookie holds: this user's, nobody's, another user's, or not known. */
type Session = "mine" | "none" | "other" | "unknown";

function readUser(data: unknown, userId: string): Session {
  if (data === null) return "none";
  if (typeof data !== "object" || !("user" in data)) return "unknown";
  const user = data.user;
  if (typeof user !== "object" || user === null || !("id" in user)) return "unknown";
  if (typeof user.id !== "string" || user.id === "") return "unknown";
  return user.id === userId ? "mine" : "other";
}

/** One fresh `getSession` request, never trusting anything but a clean answer. */
async function askSession(userId: string): Promise<Session> {
  const result: unknown = await within(
    (async () => authClient.getSession({ fetchOptions: { jsonParser: strictJson } }))(),
    SESSION_LIMIT_MS,
  );
  if (typeof result !== "object" || result === null) return "unknown";
  if (!("error" in result) || result.error !== null || !("data" in result)) return "unknown";
  return readUser(result.data, userId);
}

type Answer = "deleted" | "refused" | "none";

/** Deleted: a 2xx that parses. Refused: any other HTTP answer. No answer: a rejection or a bad 2xx body. */
async function sendDelete(): Promise<Answer> {
  try {
    const res = await fetch("/api/account", { method: "DELETE" });
    if (!res.ok) return "refused";
    return deleteAccountResponseSchema.safeParse(await res.json()).success ? "deleted" : "none";
  } catch (error) {
    console.warn("Account deletion got no answer", error);
    return "none";
  }
}

/** The account is gone on the server: clear this device, then start over as a first visit. */
async function clearAndReload(userId: string): Promise<true> {
  // The reload would forget it too; stopped first so its engine never posts for a user who left.
  clearProgressStore();
  const result = await clearLocalData(userId);
  if (!result.rowsCleared) await within(result.deleteDone, DELETE_WAIT_MS);
  window.location.replace("/");
  return true;
}

/**
 * State and action for the delete-account dialog. On success it clears this device and
 * reloads onto `/`, replacing history, so every bit of in-memory auth and client state is
 * gone and the app starts as a first visit.
 */
export function useDeleteAccount(userId: string) {
  const [open, setOpen] = useState(false);
  // A DELETE ended in no answer and the probe did not read signed out: the account may be gone.
  const unconfirmed = useRef(false);

  // Whether the account may be gone: the answer was lost and the session is no longer this user's.
  const lostAnswer = async (): Promise<boolean> => {
    const probe = await askSession(userId);
    const gone = probe === "none" || probe === "other";
    unconfirmed.current = !gone;
    return gone;
  };

  const onConfirm = async (): Promise<boolean> => {
    const who = await askSession(userId);
    if (who === "unknown") return false;
    if (who !== "mine") {
      if (unconfirmed.current) return clearAndReload(userId);
      if (who !== "other") return false;
      clearProgressStore();
      window.location.replace("/");
      return true;
    }
    const answer = await sendDelete();
    if (answer === "deleted") return clearAndReload(userId);
    if (answer === "refused") {
      unconfirmed.current = false;
      return false;
    }
    return (await lostAnswer()) ? clearAndReload(userId) : false;
  };
  return { open, setOpen, onConfirm };
}
