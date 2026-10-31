"use client";

import { useState } from "react";

import { authClient } from "@/client/auth-client";
import { useProgress } from "@/client/use-progress";
import { SaveProgressWithAuth } from "@/components/save-progress/save-progress-with-auth";

import { CONTENT } from "../_learner/content";
import { phrasesLearned } from "./phrase-count";

/** The sub-line names a count only from two up: "Your first 1 phrases" reads wrong. */
const MIN_COUNT = 2;

type ReturnTo = "/" | "/admin";

function GuestSave({ userId, returnTo }: { userId: string; returnTo: ReturnTo }) {
  const progress = useProgress({ content: CONTENT, userId });
  if (!progress.isLoaded) return null;
  const count = phrasesLearned(CONTENT, progress.state);
  return (
    <SaveProgressWithAuth
      phraseCount={count >= MIN_COUNT ? count : undefined}
      returnTo={returnTo}
    />
  );
}

/** /save on the real session: a guest sees how many phrases are waiting to be saved. */
export function SaveEntry({ login, returnTo }: { login: boolean; returnTo: ReturnTo }) {
  const { data, isPending } = authClient.useSession();
  // Latched: once the code links the account the session stops being a guest, and
  // swapping the component then would remount the flow and drop its "Saved." note.
  const [guestId, setGuestId] = useState<string | null>(null);
  if (guestId === null && data?.user.isAnonymous === true) setGuestId(data.user.id);
  // Log-in mode has no guest count to wait for.
  if (login) return <SaveProgressWithAuth login returnTo={returnTo} />;
  if (isPending) return null;
  if (guestId !== null) return <GuestSave userId={guestId} returnTo={returnTo} />;
  return <SaveProgressWithAuth returnTo={returnTo} />;
}
