"use client";

import { useState } from "react";

import { CodeStep } from "./code-step";
import type { SaveResult } from "./copy";
import { EmailStep } from "./email-step";

export interface SaveProgressProps {
  sendCode: (email: string) => Promise<SaveResult>;
  verifyCode: (email: string, code: string) => Promise<SaveResult>;
  /** Called once the code is accepted; the caller leaves the page. */
  onSaved: () => void;
  phraseCount?: number | undefined;
  notNowHref: string;
  privacyHref: string;
  title?: string | undefined;
  subLine?: string | undefined;
  hideNotNow?: boolean | undefined;
  secondaryAction?: { label: string; onClick: () => void } | undefined;
}

/** Round 5 screen 9: email, then the six-digit code. */
export function SaveProgress({ sendCode, verifyCode, onSaved, ...links }: SaveProgressProps) {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");

  if (step === "code") {
    return (
      <CodeStep
        email={email}
        verifyCode={(code) => verifyCode(email, code)}
        resend={() => sendCode(email)}
        onSaved={onSaved}
        onBack={() => {
          setStep("email");
        }}
      />
    );
  }
  return (
    <EmailStep
      initialEmail={email}
      phraseCount={links.phraseCount}
      notNowHref={links.notNowHref}
      privacyHref={links.privacyHref}
      title={links.title}
      subLine={links.subLine}
      hideNotNow={links.hideNotNow}
      secondaryAction={links.secondaryAction}
      onSend={async (address) => {
        const result = await sendCode(address);
        if (!result.ok) return result.error;
        setEmail(address);
        setStep("code");
        return null;
      }}
    />
  );
}
