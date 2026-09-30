"use client";

import { useRouter } from "next/navigation";

import { sendCode, verifyCode } from "./auth-actions";
import { SaveProgress } from "./save-progress";

/** The save-progress flow on the real Better Auth client. */
export function SaveProgressWithAuth() {
  const router = useRouter();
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
    />
  );
}
