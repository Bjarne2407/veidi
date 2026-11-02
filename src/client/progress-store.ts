// Progress kept in memory for as long as the tab lives, so a screen change on
// the client starts from the last replayed state instead of from nothing. One
// user at a time: a different user (or content) drops the previous entry. The
// device still keeps only the outbox (A11); nothing here is persisted.
import { v7 as uuidv7 } from "uuid";

import type { Content } from "@/contracts/content";
import { eventSchema, type ProgressEvent, type UnitTestEvent } from "@/contracts/events";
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

/** An event as the caller knows it; the store stamps id, at and offsetMin. */
export type ProgressEventInput = DistributiveOmit<ProgressEvent, "id" | "at" | "offsetMin">;

/** Injected by tests; taken from the mount that creates the user's entry. */
export interface ProgressStoreOptions {
  queue?: EventQueue;
  fetch?: typeof fetch;
  target?: SyncTarget;
  now?: () => number;
  syncOptions?: Omit<SyncOptions, "queue" | "userId" | "fetch" | "target">;
}

export interface ProgressSnapshot {
  state: ProgressState;
  isLoaded: boolean;
  isServerLoaded: boolean;
  status: SyncStatus;
  testEvents: readonly UnitTestEvent[];
}

interface Entry {
  userId: string;
  content: Content;
  options: ProgressStoreOptions;
  target: SyncTarget | undefined;
  /** Every event known in this tab, by id: loaded ones plus recorded ones. */
  events: Map<string, ProgressEvent>;
  snapshot: ProgressSnapshot;
  sync: Sync;
  loading: Promise<void> | undefined;
  disposed: boolean;
  /** Set by stopProgressSync: the next use starts a new engine. */
  stopped: boolean;
  onOnline: () => void;
  unsubscribe: () => void;
}

const IDLE: SyncStatus = { state: "idle", pending: 0 };
const NO_TESTS: readonly UnitTestEvent[] = [];
const EMPTY: ProgressSnapshot = {
  state: emptyState(),
  isLoaded: false,
  isServerLoaded: false,
  status: IDLE,
  testEvents: NO_TESTS,
};

let current: Entry | undefined;
const listeners = new Set<() => void>();

const testsOf = (events: readonly ProgressEvent[]): UnitTestEvent[] =>
  events.filter((e): e is UnitTestEvent => e.kind === "test");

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

// Resolved on each use, so a queue closed for another tab's delete is reopened.
const queueOf = (entry: Entry): EventQueue => entry.options.queue ?? queueFor(entry.userId);

function update(entry: Entry, patch: Partial<ProgressSnapshot>): void {
  if (entry.disposed) return;
  entry.snapshot = { ...entry.snapshot, ...patch };
  for (const listener of listeners) listener();
}

async function runLoad(entry: Entry): Promise<void> {
  const { content, options } = entry;
  const loaded = await loadProgress({
    content,
    queue: queueOf(entry),
    ...(options.fetch && { fetch: options.fetch }),
  });
  if (entry.disposed) return;
  // Events recorded while loading are in the map but maybe not in `loaded`.
  for (const e of loaded.events) entry.events.set(e.id, e);
  const all = [...entry.events.values()].sort(byAtThenId);
  if (loaded.isServerLoaded) entry.target?.removeEventListener("online", entry.onOnline);
  update(entry, {
    state: replay(all, content),
    testEvents: testsOf(all),
    isLoaded: true,
    // A failed refresh keeps the server events already known, so this never goes back.
    isServerLoaded: entry.snapshot.isServerLoaded || loaded.isServerLoaded,
  });
}

// Loads the server copy plus the outbox, joining a load already in flight. A
// retry (online, idle sync) only runs until the server copy has arrived; a
// mount always refreshes.
function load(entry: Entry, retry: boolean): Promise<void> {
  if (retry && entry.snapshot.isServerLoaded) return Promise.resolve();
  entry.loading ??= runLoad(entry).finally(() => {
    entry.loading = undefined;
  });
  return entry.loading;
}

function dispose(entry: Entry): void {
  entry.disposed = true;
  entry.target?.removeEventListener("online", entry.onOnline);
  entry.unsubscribe();
  entry.sync.stop();
}

function newSync(userId: string, options: ProgressStoreOptions): Sync {
  return createSync({
    ...options.syncOptions,
    queue: options.queue ?? queueFor(userId),
    userId,
    ...(options.fetch && { fetch: options.fetch }),
    ...(options.target && { target: options.target }),
  });
}

// Subscribes the entry to its engine and starts it.
function attach(entry: Entry): void {
  // A drained outbox proves the server is reachable: retry a load that failed.
  entry.unsubscribe = entry.sync.subscribe((status) => {
    update(entry, { status });
    if (status.state === "idle") void load(entry, true);
  });
  entry.sync.start();
  void entry.sync.flush();
}

// Replaces the entry's engine with a new, started one.
function restart(entry: Entry): void {
  entry.unsubscribe();
  entry.sync.stop();
  entry.sync = newSync(entry.userId, entry.options);
  update(entry, { status: entry.sync.status() });
  attach(entry);
}

// A halted engine is final, so a new screen gets a new one: before the store,
// every screen was a page load, and a learner who signs in again syncs again.
function restartIfHalted(entry: Entry): void {
  if (entry.snapshot.status.state === "halted") restart(entry);
}

// A stopped entry is used again when the save did not happen: sync as before.
function resumeIfStopped(entry: Entry): void {
  if (!entry.stopped) return;
  entry.stopped = false;
  if (!entry.snapshot.isServerLoaded) entry.target?.addEventListener("online", entry.onOnline);
  restart(entry);
}

function create(userId: string, content: Content, options: ProgressStoreOptions): Entry {
  const target = options.target ?? (typeof window === "undefined" ? undefined : window);
  const entry: Entry = {
    userId,
    content,
    options,
    target,
    events: new Map(),
    snapshot: { ...EMPTY, state: emptyState() },
    sync: newSync(userId, options),
    loading: undefined,
    disposed: false,
    stopped: false,
    onOnline: () => void load(entry, true),
    unsubscribe: () => undefined,
  };
  target?.addEventListener("online", entry.onOnline);
  attach(entry);
  return entry;
}

// The entry for this user and content, if it is the one held.
const held = (userId: string, content: Content): Entry | undefined =>
  current?.userId === userId && current.content === content ? current : undefined;

// The engine is never stopped on unmount: a screen change unmounts one screen
// and mounts the next, and a stop would abort an in-flight POST.
function ensure(userId: string, content: Content, options: ProgressStoreOptions): Entry {
  const entry = held(userId, content);
  if (entry) {
    resumeIfStopped(entry);
    return entry;
  }
  if (current) dispose(current);
  current = create(userId, content, options);
  return current;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The stored progress for this user, or an empty, not loaded one. Stable between changes. */
export function snapshotFor(userId: string, content: Content): ProgressSnapshot {
  return held(userId, content)?.snapshot ?? EMPTY;
}

/**
 * Called once per mount: creates the user's entry if needed, replaces a halted
 * sync engine, and loads in the background.
 */
export function refresh(userId: string, content: Content, options: ProgressStoreOptions): void {
  const entry = ensure(userId, content, options);
  restartIfHalted(entry);
  void load(entry, false);
}

/** Applies the event at once, then queues it and nudges the sync engine. */
export function recordEvent(
  userId: string,
  content: Content,
  options: ProgressStoreOptions,
  input: ProgressEventInput,
): ProgressEvent {
  const entry = ensure(userId, content, options);
  const event = stamp(input, (entry.options.now ?? Date.now)());
  entry.events.set(event.id, event);
  const { state, testEvents } = entry.snapshot;
  update(entry, {
    state: apply(state, event, content),
    ...(event.kind === "test" && { testEvents: [...testEvents, event] }),
  });
  // Notify at once, not after the write: if the outbox write fails the sync
  // engine still holds the event in memory and sends it.
  queueOf(entry)
    .enqueue(event)
    .catch((error: unknown) => {
      console.warn("Could not save the event to the outbox", error);
    });
  entry.sync.notify(event);
  return event;
}

/**
 * Stops the sync engine, aborting a request in flight, and keeps the progress
 * shown. For the save screen: a guest request answered after the guest became
 * an account would expire the account's new cookie. The events stay in the
 * outbox, and the next use of the same user starts a new engine.
 */
export function stopProgressSync(): void {
  if (!current || current.stopped) return;
  current.stopped = true;
  current.target?.removeEventListener("online", current.onOnline);
  current.unsubscribe();
  current.sync.stop();
}

/** Stops the sync engine and forgets everything: for log-out, account deletion and tests. */
export function clearProgressStore(): void {
  if (current) dispose(current);
  current = undefined;
  for (const listener of listeners) listener();
}
