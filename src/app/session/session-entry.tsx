"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { authClient } from "@/client/auth-client";
import type { UseProgress } from "@/client/use-progress";
import { LoadingSkeleton } from "@/components/settings/loading-skeleton";

import { CONTENT } from "../_learner/content";
import { Learner } from "../_learner/learner";
import { deviceOffsetMin } from "../_learner/save-gate";
import { sessionKindFrom } from "./session-kind";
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

// The session's kind from the URL (`?kind=…&lesson=…`), read once on arrival.
function Ready({ progress, isGuest }: { progress: UseProgress; isGuest: boolean }) {
  const params = useSearchParams();
  const [kind] = useState(() => {
    const now = Date.now();
    return sessionKindFrom(
      { kind: params.get("kind"), lesson: params.get("lesson") },
      { content: CONTENT, progress: progress.state, nowMs: now, offsetMin: deviceOffsetMin(now) },
    );
  });
  return <SessionLoop progress={progress} kind={kind} isGuest={isGuest} />;
}

/** The session route: nobody signed in goes home; a due gate shows instead (Learner). */
export function SessionEntry() {
  return (
    <Learner signedOut={<BackHome />}>
      {({ progress, isGuest, since }) => (
        // The query is read on the client; the boundary keeps the rest of the route prerendered.
        <Suspense fallback={<LoadingSkeleton since={since} />}>
          <Ready progress={progress} isGuest={isGuest} />
        </Suspense>
      )}
    </Learner>
  );
}
