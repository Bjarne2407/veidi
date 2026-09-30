// Pushes the outbox to the server. Flushes on enqueue (debounced), when the
// browser comes online, on an interval and when the page is hidden. Events
// leave the queue only after a 2xx, and the server ignores duplicates, so a
// retry or a double send is always safe.
import {
  getEventsResponseSchema,
  MAX_EVENTS_PER_BATCH,
  type PostEventsRequest,
} from "@/contracts/api";
import type { Content } from "@/contracts/content";
import type { ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { replay } from "@/domain/reducer";

import type { EventQueue } from "./queue";

/** "halted" is final: the server refused this session (401 or 409), so nothing is sent again. */
type SyncState = "idle" | "syncing" | "retrying" | "halted";

export interface SyncStatus {
  state: SyncState;
  /** Events still in the outbox as of the last flush step. */
  pending: number;
}

export interface SyncTarget {
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface SyncOptions {
  queue: EventQueue;
  /** The signed-in user; sent as X-Veidi-User on every POST so the server can refuse a mismatch. */
  userId: string;
  fetch?: typeof fetch;
  target?: SyncTarget;
  url?: string;
  debounceMs?: number;
  intervalMs?: number;
  backoffBaseMs?: number;
  backoffMaxMs?: number;
}

export interface Sync {
  /** Call after enqueueing: schedules a debounced flush. */
  notify: (event?: ProgressEvent) => void;
  /** Sends everything pending in batches. Joins a flush already running. */
  flush: () => Promise<void>;
  start: () => void;
  stop: () => void;
  status: () => SyncStatus;
  subscribe: (listener: (status: SyncStatus) => void) => () => void;
}

// Browsers cap keepalive request bodies at 64 KiB in total; stay under it.
const KEEPALIVE_MAX_BYTES = 60_000;

const USER_HEADER = "X-Veidi-User";

// The session no longer belongs to this user (401) or conflicts with it (409).
function isHaltStatus(status: number): boolean {
  return status === 401 || status === 409;
}

class HaltError extends Error {}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

function byAtThenId(a: ProgressEvent, b: ProgressEvent): number {
  if (a.at !== b.at) return a.at - b.at;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// A function, so TypeScript does not narrow `aborted` across awaits.
function isStopped(signal: AbortSignal): boolean {
  return signal.aborted;
}

function fitKeepalive(events: ProgressEvent[]): string | undefined {
  let batch = events.slice(0, MAX_EVENTS_PER_BATCH);
  let body = JSON.stringify({ events: batch } satisfies PostEventsRequest);
  while (utf8Bytes(body) > KEEPALIVE_MAX_BYTES && batch.length > 1) {
    batch = batch.slice(0, Math.floor(batch.length / 2));
    body = JSON.stringify({ events: batch } satisfies PostEventsRequest);
  }
  return batch.length > 0 ? body : undefined;
}

interface Config {
  queue: EventQueue;
  userId: string;
  doFetch: typeof fetch;
  target: SyncTarget | undefined;
  url: string;
  debounceMs: number;
  intervalMs: number;
  backoffBaseMs: number;
  backoffMaxMs: number;
}

class SyncEngine implements Sync {
  private current: SyncStatus = { state: "idle", pending: 0 };
  private readonly listeners = new Set<(status: SyncStatus) => void>();
  private running: Promise<void> | undefined;
  // Events known to be unacked, so pagehide can call fetch without awaiting IndexedDB.
  private readonly snapshot = new Map<string, ProgressEvent>();
  private ackedDuringPrime: Set<string> | undefined;
  private failures = 0;
  private started = false;
  private halted = false;
  // Aborted by stop(): in-flight flush requests are cancelled and a running drain quits.
  private abort = new AbortController();
  private debounceTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private intervalTimer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly c: Config) {}

  status = (): SyncStatus => this.current;

  subscribe = (listener: (status: SyncStatus) => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  notify = (event?: ProgressEvent): void => {
    if (event) {
      this.snapshot.set(event.id, event);
      // The event may be memory-only (its outbox write can fail), so show it as unsent.
      if (this.snapshot.size !== this.current.pending) {
        this.setStatus({ ...this.current, pending: this.snapshot.size });
      }
    }
    if (this.halted) return;
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      void this.flush();
    }, this.c.debounceMs);
  };

  flush = (): Promise<void> => {
    if (this.halted) return Promise.resolve();
    this.running ??= this.run().finally(() => {
      this.running = undefined;
    });
    return this.running;
  };

  start = (): void => {
    if (this.started || this.halted) return;
    this.started = true;
    if (this.abort.signal.aborted) this.abort = new AbortController();
    // Ids acked while this read is in flight must not be re-added from its stale result.
    const acked = new Set<string>();
    this.ackedDuringPrime = acked;
    this.c.queue.pending().then(
      (events) => {
        this.remember(events.filter((e) => !acked.has(e.id)));
        if (this.ackedDuringPrime === acked) this.ackedDuringPrime = undefined;
      },
      () => {
        if (this.ackedDuringPrime === acked) this.ackedDuringPrime = undefined;
      },
    );
    this.c.target?.addEventListener("online", this.onOnline);
    this.c.target?.addEventListener("pagehide", this.onHide);
    this.intervalTimer = setInterval(() => {
      void this.flush();
    }, this.c.intervalMs);
  };

  stop = (): void => {
    this.started = false;
    this.abort.abort();
    this.c.target?.removeEventListener("online", this.onOnline);
    this.c.target?.removeEventListener("pagehide", this.onHide);
    clearInterval(this.intervalTimer);
    clearTimeout(this.debounceTimer);
    clearTimeout(this.retryTimer);
  };

  private readonly onOnline = (): void => {
    void this.flush();
  };

  private readonly onHide = (): void => {
    this.flushOnHide();
  };

  private readonly remember = (events: ProgressEvent[]): void => {
    events.forEach((e) => this.snapshot.set(e.id, e));
  };

  private setStatus(next: SyncStatus): void {
    this.current = next;
    this.listeners.forEach((l) => {
      l(next);
    });
  }

  private async post(batch: ProgressEvent[], signal: AbortSignal): Promise<void> {
    const body = JSON.stringify({ events: batch } satisfies PostEventsRequest);
    const res = await this.c.doFetch(this.c.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", [USER_HEADER]: this.c.userId },
      body,
      signal,
    });
    if (isHaltStatus(res.status))
      throw new HaltError(`POST ${this.c.url} refused with ${res.status}`);
    if (!res.ok) throw new Error(`POST ${this.c.url} failed with ${res.status}`);
  }

  // Final until a new engine is created. The outbox stays as it is.
  private halt(reason: unknown, pending: number): void {
    console.warn("Event sync halted, the server refused this session", reason);
    this.halted = true;
    this.stop();
    this.setStatus({ state: "halted", pending });
  }

  private scheduleRetry(): void {
    this.failures += 1;
    const delay = Math.min(this.c.backoffMaxMs, this.c.backoffBaseMs * 2 ** (this.failures - 1));
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      void this.flush();
    }, delay);
  }

  // Everything unsent: the outbox plus the in-memory snapshot, so an event whose
  // outbox write failed is still sent. A failing outbox read falls back to the snapshot.
  private async unsent(): Promise<ProgressEvent[]> {
    try {
      this.remember(await this.c.queue.pending());
    } catch (error) {
      console.warn("Could not read the outbox, sending in-memory events only", error);
    }
    return [...this.snapshot.values()].sort(byAtThenId);
  }

  private async drain(signal: AbortSignal): Promise<void> {
    while (!isStopped(signal)) {
      const events = await this.unsent();
      if (events.length === 0 || isStopped(signal)) return;
      const batch = events.slice(0, MAX_EVENTS_PER_BATCH);
      const ids = batch.map((e) => e.id);
      await this.post(batch, signal);
      ids.forEach((id) => {
        this.snapshot.delete(id);
        this.ackedDuringPrime?.add(id);
      });
      await this.c.queue.ack(ids);
      this.setStatus({ state: "syncing", pending: events.length - batch.length });
    }
  }

  // A rejected batch is never dropped: losing an answer is worse than retrying.
  // A 401 or 409 halts the engine for good; every other failure backs off and retries.
  private async run(): Promise<void> {
    clearTimeout(this.retryTimer);
    const { signal } = this.abort;
    this.setStatus({ ...this.current, state: "syncing" });
    try {
      await this.drain(signal);
      if (isStopped(signal)) {
        this.setStatus({ ...this.current, state: "idle" });
        return;
      }
      this.failures = 0;
      this.setStatus({ state: "idle", pending: 0 });
    } catch (error) {
      if (error instanceof HaltError) {
        this.halt(error, (await this.unsent()).length);
        return;
      }
      // stop() aborted the request: not a failure, so no warning and no retry.
      if (isStopped(signal)) {
        this.setStatus({ ...this.current, state: "idle" });
        return;
      }
      console.warn("Event sync failed, will retry", error);
      const pending = (await this.unsent()).length;
      this.setStatus({ state: "retrying", pending });
      if (this.started) this.scheduleRetry();
    }
  }

  // Runs while the page is going away, so it must call fetch in the same tick:
  // it sends what fits of the in-memory snapshot with keepalive, never acks, and
  // leaves the events queued (the server dedupes the resend). text/plain avoids
  // a CORS preflight, which a keepalive request cannot do.
  private flushOnHide(): void {
    if (this.halted) return;
    const body = fitKeepalive([...this.snapshot.values()].sort(byAtThenId));
    if (body === undefined) return;
    this.c
      .doFetch(this.c.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain", [USER_HEADER]: this.c.userId },
        body,
        keepalive: true,
      })
      .catch(() => undefined);
  }
}

export function createSync(options: SyncOptions): Sync {
  return new SyncEngine({
    queue: options.queue,
    userId: options.userId,
    doFetch: options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args)),
    target: options.target ?? (typeof window === "undefined" ? undefined : window),
    url: options.url ?? "/api/events",
    debounceMs: options.debounceMs ?? 1000,
    intervalMs: options.intervalMs ?? 30_000,
    backoffBaseMs: options.backoffBaseMs ?? 2000,
    backoffMaxMs: options.backoffMaxMs ?? 60_000,
  });
}

export interface LoadOptions {
  content: Content;
  queue: EventQueue;
  fetch?: typeof fetch;
  url?: string;
}

export interface LoadedProgress {
  /** Server and pending events, one per id, ordered by at then id. */
  events: ProgressEvent[];
  state: ProgressState;
  /** False when the server copy could not be fetched and only the outbox was replayed. */
  isServerLoaded: boolean;
}

async function fetchServerEvents(doFetch: typeof fetch, url: string): Promise<ProgressEvent[]> {
  const res = await doFetch(url);
  if (!res.ok) throw new Error(`GET ${url} failed with ${res.status}`);
  return getEventsResponseSchema.parse(await res.json()).events;
}

/**
 * Loads the progress: the server's events plus the outbox, deduped by id (the
 * server copy wins), replayed into a state. A pending event the server has not
 * seen yet still counts, so an answer never disappears between flushes.
 */
export async function loadProgress(options: LoadOptions): Promise<LoadedProgress> {
  const doFetch = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  let pending: ProgressEvent[] = [];
  try {
    pending = await options.queue.pending();
  } catch (error) {
    console.warn("Could not read the outbox, using the server copy only", error);
  }
  let server: ProgressEvent[] = [];
  let isServerLoaded = true;
  try {
    server = await fetchServerEvents(doFetch, options.url ?? "/api/events");
  } catch (error) {
    // Offline or a bad response must not block the app: show what the outbox
    // has. The hook retries the load on the online event and after each
    // successful flush, until the server copy arrives.
    console.warn("Could not load events from the server, using pending events", error);
    isServerLoaded = false;
  }
  const byId = new Map<string, ProgressEvent>();
  for (const e of [...pending, ...server]) byId.set(e.id, e);
  const events = [...byId.values()].sort(byAtThenId);
  return { events, state: replay(events, options.content), isServerLoaded };
}
