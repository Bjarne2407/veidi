"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { UseProgress } from "@/client/use-progress";
import { ProgressPage } from "@/components/progress/progress-page";
import { passedScores } from "@/domain/unit-test";

import { CONTENT } from "../_learner/content";
import { Learner } from "../_learner/learner";
import { deviceOffsetMin } from "../_learner/save-gate";
import { progressView } from "./progress-view";

function BackHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}

function Loaded({ progress }: { progress: UseProgress }) {
  // Read once per mount, like home: the page is judged on arrival.
  const [now] = useState(() => Date.now());
  const scores = passedScores(CONTENT, progress.testEvents ?? []);
  return (
    <ProgressPage
      {...progressView(CONTENT, progress.state, now, deviceOffsetMin(now), scores)}
      backHref="/"
      todayHref="/"
      progressHref="/progress"
      privacyHref="/privacy"
      deleteHref="/settings"
    />
  );
}

/** The progress route: nobody signed in goes home; a due gate shows instead (Learner). */
export function ProgressEntry() {
  return (
    <Learner signedOut={<BackHome />}>{({ progress }) => <Loaded progress={progress} />}</Learner>
  );
}
