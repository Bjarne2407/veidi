"use client";

import { SyncStateContext } from "@/components/home/sync-halted-line";

import { HomeScreen } from "./home-screen";
import { Learner } from "./learner";
import { StartScreen } from "./start-screen";

/** The home route: first visit for nobody, the gate for a due guest, else home. */
export function HomeEntry() {
  return (
    <Learner signedOut={<StartScreen />}>
      {({ progress, isGuest }) => (
        <SyncStateContext value={isGuest ? null : progress.status.state}>
          <HomeScreen progress={progress} />
        </SyncStateContext>
      )}
    </Learner>
  );
}
