"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { authClient } from "@/client/auth-client";
import type { UseProgress } from "@/client/use-progress";
import { LoadingSkeleton } from "@/components/settings/loading-skeleton";

import { Learner } from "../_learner/learner";
import { useMinutes } from "../_learner/use-minutes";
import { SessionLoop } from "./session-loop";

// Right after Start, the session hook can still say "nobody" while it refetches
// the new guest's session. Ask the server before sending anyone home; if a
// session is there, the hook catches up and Learner renders the session.
function BackHome() {
  const router = useRouter();
  useEffect(() => {
    let cancelled = false;
    void authClient
      .getSession()
      .then(({ data }) => {
        if (!cancelled && !data) router.replace("/");
      })
      .catch((error: unknown) => {
        console.warn("Could not check the session", error);
        if (!cancelled) router.replace("/");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);
  return null;
}

// Waits for the saved session length, so the session starts with it and not the default.
function Ready({
  progress,
  isGuest,
  since,
}: {
  progress: UseProgress;
  isGuest: boolean;
  since: number;
}) {
  const { minutes, isLoaded } = useMinutes();
  if (!isLoaded) return <LoadingSkeleton since={since} />;
  return <SessionLoop progress={progress} minutes={minutes} isGuest={isGuest} />;
}

/** The session route: nobody signed in goes home; a due gate shows instead (Learner). */
export function SessionEntry() {
  return (
    <Learner signedOut={<BackHome />}>
      {({ progress, isGuest, since }) => (
        <Ready progress={progress} isGuest={isGuest} since={since} />
      )}
    </Learner>
  );
}
