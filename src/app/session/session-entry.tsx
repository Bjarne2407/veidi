"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { authClient } from "@/client/auth-client";
import type { UseProgress } from "@/client/use-progress";
import { SyncStateContext } from "@/components/home/sync-halted-line";
import { LoadingSkeleton } from "@/components/settings/loading-skeleton";
import { isOffered } from "@/domain/unit-test";

import { CONTENT } from "../_learner/content";
import { Learner } from "../_learner/learner";
import { deviceOffsetMin } from "../_learner/save-gate";
import { sessionKindFrom } from "./session-kind";
import { SessionLoop } from "./session-loop";
import { TestIntro, type TestIntroFrom } from "./test-intro";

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

// A unit test's link opened when that test is not offered (passed, tried today, not due): home,
// with no screen of its own (blocked.md "58 unit-test-screens stale test link").
function TestNotOffered() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}

// The session's kind from the URL (`?kind=…&lesson=…`, a test's `&unit=…&mode=…`), read once on
// arrival. A test with `intro=1` shows its intro first (plan 58); "Start the test" replaces the
// URL without it, and the route's key is the query, so the session starts from a fresh state.
// Whether a test is offered is judged on arrival too: a test the learner just finished is no
// longer offered, and its result still shows.
function Ready({ progress, isGuest }: { progress: UseProgress; isGuest: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const [{ kind, offered }] = useState(() => {
    const now = Date.now();
    const offsetMin = deviceOffsetMin(now);
    const arrived = sessionKindFrom(
      {
        kind: params.get("kind"),
        lesson: params.get("lesson"),
        unit: params.get("unit"),
        mode: params.get("mode"),
      },
      { content: CONTENT, progress: progress.state, nowMs: now, offsetMin },
    );
    const offered =
      arrived.kind !== "test" || isOffered(CONTENT, progress.state, arrived, now, offsetMin);
    return { kind: arrived, offered };
  });
  if (!offered) return <TestNotOffered />;
  if (kind.kind === "test" && params.get("intro") === "1") {
    const from: TestIntroFrom | undefined =
      params.get("from") === "progress" ? "progress" : undefined;
    return (
      <TestIntro
        unit={kind.unit}
        title={CONTENT.units.find((u) => u.unit === kind.unit)?.title ?? ""}
        mode={kind.mode}
        hasNext={CONTENT.units.some((u) => u.unit === kind.unit + 1)}
        from={from}
        onBack={() => {
          router.push(from === "progress" ? "/progress" : "/");
        }}
        onStart={() => {
          router.replace(`/session?kind=test&unit=${String(kind.unit)}&mode=${kind.mode}`);
        }}
      />
    );
  }
  return <SessionLoop progress={progress} kind={kind} isGuest={isGuest} />;
}

// The query is the key: a new query (the intro's Start, a result's "Test out of unit …") is a new arrival.
function Arrival({ progress, isGuest }: { progress: UseProgress; isGuest: boolean }) {
  const params = useSearchParams();
  return <Ready key={params.toString()} progress={progress} isGuest={isGuest} />;
}

/** The session route: nobody signed in goes home; a due gate shows instead (Learner). */
export function SessionEntry() {
  return (
    <Learner signedOut={<BackHome />}>
      {({ progress, isGuest, since }) => (
        // The query is read on the client; the boundary keeps the rest of the route prerendered.
        <SyncStateContext value={isGuest ? null : progress.status.state}>
          <Suspense fallback={<LoadingSkeleton since={since} />}>
            <Arrival progress={progress} isGuest={isGuest} />
          </Suspense>
        </SyncStateContext>
      )}
    </Learner>
  );
}
