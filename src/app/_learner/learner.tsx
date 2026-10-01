"use client";

import { type ReactNode, useEffect, useState } from "react";

import { authClient } from "@/client/auth-client";
import { useDeviceSettings } from "@/client/use-device-settings";
import { type UseProgress, useProgress } from "@/client/use-progress";
import { LoadingSkeleton } from "@/components/settings/loading-skeleton";

import { CONTENT } from "./content";
import { deviceOffsetMin, isGateDue } from "./save-gate";
import { SaveGate } from "./save-gate-screen";

interface LearnerContext {
  userId: string;
  isGuest: boolean;
  progress: UseProgress;
  /** When this route began loading: pass to a later `LoadingSkeleton` so its delay is not restarted. */
  since: number;
}

export interface LearnerProps {
  /** Shown when nobody is signed in (home: the first-visit screen). */
  signedOut: ReactNode;
  /** Rendered once progress is loaded, and never for a guest whose gate is due. */
  children: (learner: LearnerContext) => ReactNode;
}

interface SignedInProps {
  userId: string;
  isGuest: boolean;
  since: number;
  children: LearnerProps["children"];
}

function SignedIn({ userId, isGuest, since, children }: SignedInProps) {
  const progress = useProgress({ content: CONTENT, userId });
  // Read once per mount: the gate is judged on arrival, not re-timed on every render.
  const [now] = useState(() => Date.now());
  if (!progress.isLoaded) return <LoadingSkeleton since={since} />;
  if (isGuest) {
    if (isGateDue(progress.state, now, deviceOffsetMin(now))) return <SaveGate />;
  }
  return children({ userId, isGuest, progress, since });
}

// A session check with no answer after this long is given up and asked again.
const UNANSWERED_MS = 8000;
// The wait before asking again doubles with every try, like the event sync's backoff.
const BACKOFF_BASE_MS = 2000;
const BACKOFF_MAX_MS = 30_000;
// The server's "nobody is signed in" as an error: an answer, so it is not asked again.
const UNAUTHORIZED = 401;

/**
 * The auth session, asked again while there is no answer: a check that fails (a 500,
 * no network) or stays unanswered keeps `isWaiting` true until one answers. Only a
 * page without a session asks again, so a learner already on the screen stays there.
 */
function useSessionCheck() {
  const { data, error, isPending, refetch } = authClient.useSession();
  const hasFailed = !data && !isPending && error != null && error.status !== UNAUTHORIZED;
  const isWaiting = !data && (isPending || hasFailed);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!isWaiting) return;
    const backoff = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** tries);
    // Counted from this page's last try: a check Better Auth restarts by itself (the
    // tab shown again, back online) does not restart the wait.
    const timer = setTimeout(
      () => {
        setTries((count) => count + 1);
        // Better Auth aborts the request still in flight and ignores its late answer.
        void refetch();
      },
      hasFailed ? backoff : Math.max(UNANSWERED_MS, backoff),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [isWaiting, hasFailed, tries, refetch]);
  return { data, isWaiting };
}

/** Resolves the auth session and progress for a route, with the day-one gate in front. */
export function Learner({ signedOut, children }: LearnerProps) {
  // Puts the saved theme and Sounds switch to work on every learner route.
  useDeviceSettings();
  const { data, isWaiting } = useSessionCheck();
  // Every loading phase of this route counts its 300 ms from here, so the skeleton
  // appears once and survives the hand-off between phases.
  const [since] = useState(() => Date.now());
  if (isWaiting) return <LoadingSkeleton since={since} />;
  if (!data) return signedOut;
  return (
    <SignedIn userId={data.user.id} isGuest={data.user.isAnonymous === true} since={since}>
      {children}
    </SignedIn>
  );
}
