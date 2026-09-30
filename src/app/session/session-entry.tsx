"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import type { UseProgress } from "@/client/use-progress";

import { Learner } from "../_learner/learner";
import { useMinutes } from "../_learner/use-minutes";
import { SessionLoop } from "./session-loop";

function BackHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}

// Waits for the saved session length, so the session starts with it and not the default.
function Ready({ progress, isGuest }: { progress: UseProgress; isGuest: boolean }) {
  const { minutes, isLoaded } = useMinutes();
  if (!isLoaded) return null;
  return <SessionLoop progress={progress} minutes={minutes} isGuest={isGuest} />;
}

/** The session route: nobody signed in goes home; a due gate shows instead (Learner). */
export function SessionEntry() {
  return (
    <Learner signedOut={<BackHome />}>
      {({ progress, isGuest }) => <Ready progress={progress} isGuest={isGuest} />}
    </Learner>
  );
}
