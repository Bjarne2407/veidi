"use client";

import { cn } from "cn";
import { useEffect, useId, useRef } from "react";

import { HomeIcon } from "@/components/home/home-icon";
import { Button } from "@/components/ui/button";

import { CodeInput } from "./code-input";
import { codeSubLine, ERROR_COPY, resendIn, SAVE_COPY, type SaveResult } from "./copy";
import { BAR, BAR_INNER, COLUMN, GROW, ICON_BTN, SCREEN, SUB, TITLE } from "./styles";
import { useCodeCheck } from "./use-code-check";

export interface CodeStepProps {
  email: string;
  verifyCode: (code: string) => Promise<SaveResult>;
  resend: () => Promise<SaveResult>;
  onSaved: () => void;
  /** Back to the email step: the top-bar Back and "Use a different email". */
  onBack: () => void;
}

/** Round 5 screen 9, step 2: the six-digit code, checked on the sixth digit. */
export function CodeStep({ email, verifyCode, resend, onSaved, onBack }: CodeStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const noteId = useId();
  const check = useCodeCheck({ verifyCode, resend, onSaved, inputRef });
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const saved = check.status === "saved";
  const note = saved ? SAVE_COPY.saved : check.error ? ERROR_COPY[check.error] : SAVE_COPY.codeHint;

  return (
    <div className={SCREEN}>
      <header className={BAR}>
        <div className={BAR_INNER}>
          <button type="button" aria-label={SAVE_COPY.back} className={ICON_BTN} onClick={onBack}>
            <HomeIcon name="back" />
          </button>
        </div>
      </header>
      <main className={COLUMN}>
        <h1 className={TITLE}>{SAVE_COPY.codeTitle}</h1>
        <p className={SUB}>{codeSubLine(email)}</p>
        <CodeInput
          digits={check.digits}
          onDigits={check.onDigits}
          inputRef={inputRef}
          done={saved}
          readOnly={check.status !== "idle"}
          noteId={noteId}
        />
        <p
          id={noteId}
          aria-live="polite"
          className={cn(
            "text-ink-3 m-0 mt-2 min-h-[1.5em] text-sm",
            saved && "text-brand font-semibold",
            check.error && "text-wrong",
          )}
        >
          {note}
        </p>
        <div className={GROW} />
        <Button variant="quiet" full disabled={check.secondsLeft > 0} onClick={check.onResend}>
          {check.secondsLeft > 0 ? resendIn(check.secondsLeft) : SAVE_COPY.resend}
        </Button>
        <Button variant="quiet" full onClick={onBack}>
          {SAVE_COPY.differentEmail}
        </Button>
      </main>
    </div>
  );
}
