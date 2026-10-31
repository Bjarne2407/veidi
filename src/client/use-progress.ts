// The progress hook: reads the user's progress from the in-memory store, so a
// screen change starts from the last state, and refreshes it in the background
// once per mount. Recording is optimistic (state first, then the outbox, then a
// sync nudge). Options are read once, on mount, except content and userId.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { Content } from "@/contracts/content";
import type { ProgressEvent, UnitTestEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";

import {
  type ProgressEventInput,
  type ProgressStoreOptions,
  recordEvent,
  refresh,
  snapshotFor,
  subscribe,
} from "./progress-store";
import type { SyncStatus } from "./sync";

export interface UseProgressOptions extends ProgressStoreOptions {
  content: Content;
  /** The signed-in user. A new id restarts the hook with that user's own outbox. */
  userId: string;
}

export interface UseProgress {
  state: ProgressState;
  /** False until the first load (server or outbox) has finished. */
  isLoaded: boolean;
  /** False until the server copy has been fetched; the state may miss server-only events. */
  isServerLoaded: boolean;
  status: SyncStatus;
  /**
   * Every unit test event known, loaded or recorded, in no set order: the score
   * Progress shows is not in the state (no contract change). Optional so a
   * hand-made value without it still types; the hook always fills it.
   */
  testEvents?: readonly UnitTestEvent[];
  record: (input: ProgressEventInput) => ProgressEvent;
}

export function useProgress(options: UseProgressOptions): UseProgress {
  const { content, userId } = options;
  const [initial] = useState(options);
  const getSnapshot = useCallback(() => snapshotFor(userId, content), [content, userId]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    refresh(userId, content, initial);
  }, [content, initial, userId]);

  const record = useCallback(
    // record runs in the browser only, so opening the user's queue there is safe.
    (input: ProgressEventInput): ProgressEvent => recordEvent(userId, content, initial, input),
    [content, initial, userId],
  );

  return { ...snapshot, record };
}
