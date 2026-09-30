"use client";

import { HomeScreen } from "./home-screen";
import { Learner } from "./learner";
import { StartScreen } from "./start-screen";

/** The home route: first visit for nobody, the gate for a due guest, else home. */
export function HomeEntry() {
  return (
    <Learner signedOut={<StartScreen />}>
      {({ progress }) => <HomeScreen progress={progress} />}
    </Learner>
  );
}
