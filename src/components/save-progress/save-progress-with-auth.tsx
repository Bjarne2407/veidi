"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { sendCode, verifyCode } from "./auth-actions";
import { SaveProgress } from "./save-progress";

export interface SaveProgressWithAuthProps {
  /** Set for the day-one gate: this heading, no "Not now", a quiet "I already have an account". */
  gateTitle?: string;
}

/** The save-progress flow on the real Better Auth client. */
export function SaveProgressWithAuth({ gateTitle }: SaveProgressWithAuthProps = {}) {
  const router = useRouter();
  // The same email-code flow serves new and existing accounts; only the words change.
  const [login, setLogin] = useState(false);
  return (
    <SaveProgress
      sendCode={sendCode}
      verifyCode={verifyCode}
      onSaved={() => {
        // Replace, so Back from home does not land on a used code.
        router.replace("/");
      }}
      notNowHref="/"
      privacyHref="/privacy"
      {...(gateTitle !== undefined && {
        title: login ? "Log in" : gateTitle,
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
