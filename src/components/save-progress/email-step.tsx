"use client";

import Link from "next/link";
import { type SubmitEvent, useState } from "react";

import { Penguin } from "@/components/kit/penguin";
import { Wordmark } from "@/components/kit/wordmark";
import { Button } from "@/components/ui/button";

import { emailSubLine, ERROR_COPY, SAVE_COPY, type SaveErrorKind } from "./copy";
import { EmailField } from "./email-field";
import { BAR, BAR_INNER, COLUMN, GROW, QUIET_LINK, SCREEN, SUB, TITLE } from "./styles";

export interface EmailStepProps {
  /** The address typed last time, when coming back from the code step. */
  initialEmail: string;
  /** Known once replay is wired (plan 14); without it the sub-line has no count. */
  phraseCount?: number | undefined;
  /** Resolves with an error kind when no code was sent. */
  onSend: (email: string) => Promise<SaveErrorKind | null>;
  notNowHref: string;
  privacyHref: string;
  /** Replaces the heading. */
  title?: string | undefined;
  /** Replaces the save sub-line (log-in). */
  subLine?: string | undefined;
  /** Drops "Not now" (the gate). */
  hideNotNow?: boolean | undefined;
  /** A quiet action shown where "Not now" would be. */
  secondaryAction?: { label: string; onClick: () => void } | undefined;
}

const LINK =
  "text-ink-3 decoration-rule mx-auto inline-flex min-h-11 items-center px-1 text-xs underline underline-offset-[3px]";

interface AlternativesProps {
  notNowHref: string | undefined;
  secondaryAction: EmailStepProps["secondaryAction"];
}

function Alternatives({ notNowHref, secondaryAction }: AlternativesProps) {
  return (
    <>
      {notNowHref !== undefined && (
        <Link href={notNowHref} className={QUIET_LINK}>
          {SAVE_COPY.notNow}
        </Link>
      )}
      {secondaryAction && (
        <Button variant="quiet" full onClick={secondaryAction.onClick}>
          {secondaryAction.label}
        </Button>
      )}
    </>
  );
}

/** Round 5 screen 9, step 1: the email field and "Send code". */
export function EmailStep({
  initialEmail,
  phraseCount,
  onSend,
  notNowHref,
  privacyHref,
  title,
  subLine,
  hideNotNow,
  secondaryAction,
}: EmailStepProps) {
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<SaveErrorKind | null>(null);

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    // The browser explains what is wrong with the address; no copy of our own.
    if (!e.currentTarget.reportValidity() || sending) return;
    setSending(true);
    setError(null);
    void onSend(email.trim()).then((kind) => {
      setSending(false);
      setError(kind);
    });
  };

  return (
    <div className={SCREEN}>
      <header className={`${BAR} hidden md:block`}>
        <div className={BAR_INNER}>
          <Wordmark />
        </div>
      </header>
      <main className={COLUMN}>
        <Penguin pose="encourage" size={96} className="mx-auto size-24" />
        <h1 className={TITLE}>{title ?? SAVE_COPY.emailTitle}</h1>
        <p className={SUB}>{subLine ?? emailSubLine(phraseCount)}</p>
        <form noValidate className="contents" onSubmit={submit}>
          <EmailField value={email} onChange={setEmail} />
          {error && (
            <p role="alert" className="text-wrong m-0 text-sm">
              {ERROR_COPY[error]}
            </p>
          )}
          <Button type="submit" variant="accent" full disabled={sending}>
            {SAVE_COPY.sendCode}
          </Button>
        </form>
        <Alternatives
          notNowHref={hideNotNow ? undefined : notNowHref}
          secondaryAction={secondaryAction}
        />
        <div className={GROW} />
        <Link href={privacyHref} className={LINK}>
          {SAVE_COPY.howWeUseEmail}
        </Link>
      </main>
    </div>
  );
}
