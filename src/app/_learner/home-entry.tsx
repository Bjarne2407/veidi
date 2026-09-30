"use client";

import { Learner } from "./learner";
import { StartScreen } from "./start-screen";

/** The home route: first visit for nobody, the gate for a due guest, else home (step 3). */
export function HomeEntry() {
  return <Learner signedOut={<StartScreen />}>{() => <main />}</Learner>;
}
