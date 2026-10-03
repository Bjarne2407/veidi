"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import type { UseProgress } from "@/client/use-progress";
import { NotFound } from "@/components/home/not-found";

import { AUDIO, CONTENT } from "../../_learner/content";
import { Learner } from "../../_learner/learner";
import { lessonOf, practiceHref } from "../lesson-of";
import { LessonPage } from "../lesson-page";

function BackHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}

function Loaded({ id, progress }: { id: string; progress: UseProgress }) {
  const router = useRouter();
  const found = lessonOf(CONTENT, id);
  // Progress lives on the device, so a lesson not introduced yet is only known here: the app's
  // not-found screen in place, as `not-found.tsx` draws it.
  if (!found || progress.state.lessons[id] === undefined) return <NotFound homeHref="/" />;
  return (
    <LessonPage
      lesson={found.lesson}
      unit={found.unit}
      audio={AUDIO}
      progressHref="/progress"
      onPractise={() => {
        router.push(practiceHref(id));
      }}
    />
  );
}

/** The lesson route: nobody signed in goes home; a due gate shows instead (Learner). */
export function LessonEntry({ id }: { id: string }) {
  return (
    <Learner signedOut={<BackHome />}>
      {({ progress }) => <Loaded id={id} progress={progress} />}
    </Learner>
  );
}
