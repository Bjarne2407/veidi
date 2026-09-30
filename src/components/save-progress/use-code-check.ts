"use client";

import { type RefObject, useState } from "react";

import { CODE_LENGTH } from "./code-input";
import type { SaveErrorKind, SaveResult } from "./copy";
import { useCountdown } from "./use-countdown";

const RESEND_SECONDS = 60;

// Both need a fresh code, so the resend wait is dropped.
const NEEDS_NEW_CODE: readonly SaveErrorKind[] = ["expired", "too-many-tries"];

interface Options {
  verifyCode: (code: string) => Promise<SaveResult>;
  resend: () => Promise<SaveResult>;
  onSaved: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

/** State of the code step: the digits, the check on the sixth one, errors and the resend wait. */
export function useCodeCheck({ verifyCode, resend, onSaved, inputRef }: Options) {
  const [digits, setDigits] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "saved">("idle");
  const [error, setError] = useState<SaveErrorKind | null>(null);
  const countdown = useCountdown(RESEND_SECONDS);

  const fail = (kind: SaveErrorKind) => {
    setError(kind);
    setDigits("");
    setStatus("idle");
    inputRef.current?.focus();
  };

  const onDigits = (next: string) => {
    if (status !== "idle") return;
    setDigits(next);
    setError(null);
    if (next.length < CODE_LENGTH) return;
    setStatus("checking");
    void verifyCode(next).then((result) => {
      if (result.ok) {
        setStatus("saved");
        onSaved();
        return;
      }
      if (NEEDS_NEW_CODE.includes(result.error)) countdown.stop();
      fail(result.error);
    });
  };

  const onResend = () => {
    countdown.restart();
    setDigits("");
    setError(null);
    inputRef.current?.focus();
    void resend().then((result) => {
      if (result.ok) return;
      // Nothing was sent, so there is nothing to wait for.
      countdown.stop();
      fail(result.error);
    });
  };

  return { digits, status, error, secondsLeft: countdown.seconds, onDigits, onResend };
}
