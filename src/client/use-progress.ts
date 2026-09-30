// The progress hook: replays the loaded event log into state, records new
// events optimistically (state first, then the outbox, then a sync nudge) and
// reports the sync status. Options are read once, on mount, except content and userId.
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { v7 as uuidv7 } from "uuid";

import type { Content } from "@/contracts/content";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { apply, emptyState, replay } from "@/domain/reducer";

import { type EventQueue, queueFor } from "./queue";
import {
  createSync,
  loadProgress,
  type Sync,
  type SyncOptions,
  type SyncStatus,
  type SyncTarget,
} from "./sync";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** An event as the caller knows it; the hook stamps id, at and offsetMin. */
type ProgressEventInput = DistributiveOmit<ProgressEvent, "id" | "at" | "offsetMin">;

export interface UseProgressOptions {
  content: Content;
  /** The signed-in user. A new id restarts the hook with that user's own outbox. */
  userId: string;
  queue?: EventQueue;
  fetch?: typeof fetch;
  target?: SyncTarget;
  now?: () => number;
  syncOptions?: Omit<SyncOptions, "queue" | "userId" | "fetch" | "target">;
}

export interface UseProgress {
  state: ProgressState;
  /** False until the first load (server or outbox) has finished. */
  isLoaded: boolean;
  /** False until the server copy has been fetched; the state may miss server-only events. */
  isServerLoaded: boolean;
  status: SyncStatus;
  record: (input: ProgressEventInput) => ProgressEvent;
}

const IDLE: SyncStatus = { state: "idle", pending: 0 };

function byAtThenId(a: ProgressEvent, b: ProgressEvent): number {
  if (a.at !== b.at) return a.at - b.at;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function stamp(input: ProgressEventInput, at: number): ProgressEvent {
  return eventSchema.parse({
    ...input,
    id: uuidv7(),
    at,
    // `0 - x`, not `-x`: on a UTC device `-0` would survive IndexedDB but the server returns 0.
    offsetMin: 0 - new Date(at).getTimezoneOffset(),
  });
}

// Before the mount effect there is no sync yet; the event is still queued, and
// the flush on start sends it.
function enqueueAndNotify(queue: EventQueue, sync: Sync | undefined, event: ProgressEvent): void {
  // Notify at once, not after the write: if the outbox write fails the sync
  // engine still holds the event in memory and sends it.
  queue.enqueue(event).catch((error: unknown) => {
    console.warn("Could not save the event to the outbox", error);
  });
  sync?.notify(event);
}

// A different user in the same tab: drop the previous user's state at once.
function useResetOnUser(
  userId: string,
  setState: Dispatch<SetStateAction<ProgressState>>,
  setIsLoaded: (v: boolean) => void,
  setIsServerLoaded: (v: boolean) => void,
  setStatus: (s: SyncStatus) => void,
): void {
  const [seenUser, setSeenUser] = useState(userId);
  if (seenUser === userId) return;
  setSeenUser(userId);
  setState(emptyState());
  setIsLoaded(false);
  setIsServerLoaded(false);
  setStatus(IDLE);
}

interface LoaderDeps {
  content: Content;
  queue: EventQueue;
  target: SyncTarget | undefined;
  /** The session's events by id; loaded events are merged into it. */
  events: Map<string, ProgressEvent>;
  fetch: typeof fetch | undefined;
  onLoaded: (state: ProgressState, serverLoaded: boolean) => void;
}

// Loads the server copy plus the outbox. Retried on the online event and by the
// caller after a successful flush, until the server copy has arrived.
function makeLoader(d: LoaderDeps) {
  let cancelled = false;
  let loading = false;
  let serverLoaded = false;
  const onOnline = (): void => {
    void load();
  };
  async function load(): Promise<void> {
    if (loading || serverLoaded) return;
    loading = true;
    const loaded = await loadProgress({
      content: d.content,
      queue: d.queue,
      ...(d.fetch && { fetch: d.fetch }),
    }).finally(() => {
      loading = false;
    });
    if (cancelled) return;
    // Events recorded while loading are in the map but maybe not in `loaded`.
    for (const e of loaded.events) d.events.set(e.id, e);
    const all = [...d.events.values()].sort(byAtThenId);
    serverLoaded = loaded.isServerLoaded;
    if (serverLoaded) d.target?.removeEventListener("online", onOnline);
    d.onLoaded(replay(all, d.content), serverLoaded);
  }
  return {
    load,
    listen: (): void => {
      d.target?.addEventListener("online", onOnline);
    },
    cancel: (): void => {
      cancelled = true;
      d.target?.removeEventListener("online", onOnline);
    },
  };
}

export function useProgress(options: UseProgressOptions): UseProgress {
  const { content, userId } = options;
  const [initial] = useState(options);
  const [state, setState] = useState<ProgressState>(emptyState);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isServerLoaded, setIsServerLoaded] = useState(false);
  const [status, setStatus] = useState<SyncStatus>(IDLE);
  // Every event known in this session, by id: loaded ones plus recorded ones.
  const events = useRef(new Map<string, ProgressEvent>());
  useResetOnUser(userId, setState, setIsLoaded, setIsServerLoaded, setStatus);
  const engine = useRef<{ queue: EventQueue; sync: Sync } | undefined>(undefined);

  useEffect(() => {
    events.current = new Map();
    const queue = initial.queue ?? queueFor(userId);
    const target = initial.target ?? (typeof window === "undefined" ? undefined : window);
    const io = {
      ...(initial.fetch && { fetch: initial.fetch }),
      ...(initial.target && { target: initial.target }),
    };
    const sync = createSync({ ...initial.syncOptions, queue, userId, ...io });
    engine.current = { queue, sync };
    const loader = makeLoader({
      content,
      queue,
      target,
      events: events.current,
      fetch: initial.fetch,
      onLoaded: (next, serverLoaded) => {
        setState(next);
        setIsLoaded(true);
        if (serverLoaded) setIsServerLoaded(true);
      },
    });

    // A drained outbox proves the server is reachable: retry a load that failed.
    const unsubscribe = sync.subscribe((s) => {
      setStatus(s);
      if (s.state === "idle") void loader.load();
    });
    loader.listen();
    sync.start();
    void loader.load();
    void sync.flush();
    return () => {
      loader.cancel();
      unsubscribe();
      sync.stop();
      engine.current = undefined;
    };
  }, [content, initial, userId]);

  const { now, queue } = initial;
  const record = useCallback(
    (input: ProgressEventInput): ProgressEvent => {
      const event = stamp(input, (now ?? Date.now)());
      events.current.set(event.id, event);
      setState((s) => apply(s, event, content));
      // record runs in the browser only, so opening the user's queue here is safe.
      enqueueAndNotify(queue ?? queueFor(userId), engine.current?.sync, event);
      return event;
    },
    [content, now, queue, userId],
  );

  return { state, isLoaded, isServerLoaded, status, record };
}
