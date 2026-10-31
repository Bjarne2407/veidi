"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/client/auth-client";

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

/** The save-progress flow on the real Better Auth client. */
export function SaveProgressWithAuth({
  gateTitle,
  login: startInLogin = false,
  phraseCount,
  returnTo = "/",
}: SaveProgressWithAuthProps = {}) {
  const router = useRouter();
  // The same email-code flow serves new and existing accounts; only the words change.
  const [login, setLogin] = useState(startInLogin);
  const { data } = authClient.useSession();
  const guestId = data?.user.isAnonymous === true ? data.user.id : null;

  // Linking happens at verify, and the guest's outbox is a separate local database
  // the server cannot see: send it first, and do not link while that fails. The
  // code is not used up, so the learner can type it again.
  const verifyAndLink = async (email: string, otp: string): Promise<SaveResult> => {
    if (guestId !== null && !(await flushGuestOutbox(guestId))) {
      return { ok: false, error: "unknown" };
    }
    return verifyCode(email, otp);
  };
  return (
    <SaveProgress
      sendCode={sendCode}
      verifyCode={verifyAndLink}
      onSaved={() => {
        // Replace, so Back from home does not land on a used code.
        router.replace(returnTo);
      }}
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
