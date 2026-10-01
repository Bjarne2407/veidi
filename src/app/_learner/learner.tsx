"use client";

import { type ReactNode, useState } from "react";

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

/** Resolves the auth session and progress for a route, with the day-one gate in front. */
export function Learner({ signedOut, children }: LearnerProps) {
  // Puts the saved theme and Sounds switch to work on every learner route.
  useDeviceSettings();
  const { data, isPending } = authClient.useSession();
  // Every loading phase of this route counts its 300 ms from here, so the skeleton
  // appears once and survives the hand-off between phases.
  const [since] = useState(() => Date.now());
  if (isPending) return <LoadingSkeleton since={since} />;
  if (!data) return signedOut;
  return (
    <SignedIn userId={data.user.id} isGuest={data.user.isAnonymous === true} since={since}>
      {children}
    </SignedIn>
  );
}
