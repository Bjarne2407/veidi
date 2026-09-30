import type { SessionController } from "@/client/session-controller";

/** The controller plus a way to re-render after it moved on to the next activity. */
export interface Run {
  controller: SessionController;
  refresh: () => void;
}
