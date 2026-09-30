import { SaveProgressWithAuth } from "@/components/save-progress/save-progress-with-auth";

import { GATE_TITLE } from "./save-gate";

/** The save screen as a gate: no "Not now", a quiet "I already have an account". */
export function SaveGate() {
  return <SaveProgressWithAuth gateTitle={GATE_TITLE} />;
}
