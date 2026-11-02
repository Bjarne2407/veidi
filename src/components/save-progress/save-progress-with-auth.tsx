"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { authClient } from "@/client/auth-client";
import { stopProgressSync } from "@/client/progress-store";

import { flushGuestOutbox, sendCode, verifyCode } from "./auth-actions";
import { LOGIN_SUB_LINE, type SaveResult } from "./copy";
import { SaveProgress } from "./save-progress";

export interface SaveProgressWithAuthProps {
  /** Set for the day-one gate: this heading, no "Not now", a quiet "I already have an account". */
  gateTitle?: string;
  /** Start in log-in mode: title "Log in", no "Not now", no secondary action. */
  login?: boolean;
  /** Phrases learned so far; the sub-line names them when given. */
  phraseCount?: number | undefined;
  /** Where to go once the code is verified; home unless the page says otherwise. */
  returnTo?: "/" | "/admin";
}

// How long the saved screen waits for the new session before going on without it.
const SESSION_WAIT_MS = 3000;

/**
 * Goes to `returnTo` once the auth client holds the session the code made, so the next page
 * is drawn for the account and not drawn again when it arrives (a saved guest gets a new
 * user id, and home drawn twice closes a sheet opened on it). Better Auth asks for the new
 * session itself right after sign-in; a failed or unanswered ask goes on with what the
 * client has.
 * Returns `onSaved`.
 */
function useReplaceOnNewSession(returnTo: string): () => void {
  const router = useRouter();
  const { data, error, isRefetching } = authClient.useSession();
  // The session held when the code was verified: null for none, undefined until then.
  const [savedOver, setSavedOver] = useState<string | null>();
  const isNew = savedOver !== undefined && data != null && data.session.id !== savedOver;
  const hasFailed = savedOver !== undefined && error != null && !isRefetching;
  useEffect(() => {
    if (savedOver === undefined) return;
    // Replace, so Back from home does not land on a used code.
    const go = () => {
      router.replace(returnTo);
    };
    if (isNew || hasFailed) {
      go();
      return;
    }
    // A session answer that never comes must not keep the learner here.
    const timer = setTimeout(go, SESSION_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [savedOver, isNew, hasFailed, router, returnTo]);
  return () => {
    setSavedOver(data?.session.id ?? null);
  };
}

/** The save-progress flow on the real Better Auth client. */
export function SaveProgressWithAuth({
  gateTitle,
  login: startInLogin = false,
  phraseCount,
  returnTo = "/",
}: SaveProgressWithAuthProps = {}) {
  const onSaved = useReplaceOnNewSession(returnTo);
  // The same email-code flow serves new and existing accounts; only the words change.
  const [login, setLogin] = useState(startInLogin);
  const { data } = authClient.useSession();
  const guestId = data?.user.isAnonymous === true ? data.user.id : null;

  // Linking happens at verify, and the guest's outbox is a separate local database
  // the server cannot see: send it first, and do not link while that fails. The
  // code is not used up, so the learner can type it again.
  const verifyAndLink = async (email: string, otp: string): Promise<SaveResult> => {
    // A guest request answered after the link would expire the account's new session cookie.
    stopProgressSync();
    if (guestId !== null && !(await flushGuestOutbox(guestId))) {
      return { ok: false, error: "unknown" };
    }
    return verifyCode(email, otp);
  };
  return (
    <SaveProgress
      sendCode={sendCode}
      verifyCode={verifyAndLink}
      onSaved={onSaved}
      phraseCount={phraseCount}
      notNowHref="/"
      privacyHref="/privacy"
      {...((gateTitle !== undefined || startInLogin) && {
        title: login ? "Log in" : gateTitle,
        subLine: login ? LOGIN_SUB_LINE : undefined,
        hideNotNow: true,
        secondaryAction: login
          ? undefined
          : {
              label: "I already have an account",
              onClick: () => {
                setLogin(true);
              },
            },
      })}
    />
  );
}
