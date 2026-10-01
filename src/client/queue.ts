// The outbox: events not yet acknowledged by the server, kept in IndexedDB so
// they survive reloads and offline use. Keyed by event id, so enqueueing the
// same event twice keeps one row. Rows are validated on read.
import { type DBSchema, type IDBPDatabase, openDB } from "idb";

import { eventSchema, type ProgressEvent } from "@/contracts/events";

const STORE = "outbox";

interface QueueDb extends DBSchema {
  outbox: { key: string; value: ProgressEvent };
}

export interface EventQueue {
  /** Stores the event; a second enqueue of the same id keeps one row. */
  enqueue: (event: ProgressEvent) => Promise<void>;
  /** Valid unacknowledged events, ordered by at then id. Corrupted rows are dropped. */
  pending: () => Promise<ProgressEvent[]>;
  /** Removes events the server has accepted. Unknown ids are ignored. */
  ack: (ids: readonly string[]) => Promise<void>;
  close: () => void;
}

function warn(message: string, detail: unknown): void {
  console.warn(message, detail);
}

function byAtThenId(a: ProgressEvent, b: ProgressEvent): number {
  if (a.at !== b.at) return a.at - b.at;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** Opens the queue database. One database per name. */
export function openQueue(name: string): EventQueue {
  const dbPromise: Promise<IDBPDatabase<QueueDb>> = openDB<QueueDb>(name, 1, {
    upgrade(db) {
      db.createObjectStore(STORE, { keyPath: "id" });
    },
    // Another tab is deleting this database: let go of it so the delete is never
    // blocked by this tab, and have the next queueFor open afresh.
    blocking() {
      queue.close();
      for (const [userId, cached] of perUser) if (cached === queue) perUser.delete(userId);
    },
  });

  const queue: EventQueue = {
    async enqueue(event) {
      const db = await dbPromise;
      await db.put(STORE, eventSchema.parse(event));
    },
    async pending() {
      const db = await dbPromise;
      const tx = db.transaction(STORE, "readwrite");
      const valid: ProgressEvent[] = [];
      let cursor = await tx.store.openCursor();
      while (cursor) {
        const parsed = eventSchema.safeParse(cursor.value);
        if (parsed.success) {
          valid.push(parsed.data);
        } else {
          warn("Dropped a corrupted queued event", { key: cursor.key, error: parsed.error });
          await cursor.delete();
        }
        cursor = await cursor.continue();
      }
      await tx.done;
      return valid.sort(byAtThenId);
    },
    async ack(ids) {
      const db = await dbPromise;
      const tx = db.transaction(STORE, "readwrite");
      await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
    },
    close() {
      // A queue whose open failed has nothing to close; that is not an unhandled rejection.
      dbPromise.then(
        (db) => {
          db.close();
        },
        () => undefined,
      );
    },
  };
  return queue;
}

const perUser = new Map<string, EventQueue>();

/**
 * The signed-in user's queue, opened on first use in the browser. Rows are per
 * user. The sync engine stops at the first 401 or 409 and tags every POST with
 * the user id (X-Veidi-User); the server-side check of that header is still
 * pending (docs/plans/blocked.md), so until then a stale tab can still post
 * under another account's cookie.
 */
export function queueFor(userId: string): EventQueue {
  if (userId === "") throw new Error("queueFor needs a user id");
  let q = perUser.get(userId);
  if (!q) {
    q = openQueue(`veidi-queue-${userId}`);
    perUser.set(userId, q);
  }
  return q;
}

/** Closes the user's cached queue and drops it, so the next queueFor opens afresh. */
export function forgetQueue(userId: string): void {
  const q = perUser.get(userId);
  if (!q) return;
  perUser.delete(userId);
  q.close();
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && "name" in error && error.name === "AbortError"
  );
}

// Opens the user's database without ever creating it: a first-time open aborts
// its own upgrade, which counts as "nothing to empty" and is reported as undefined.
async function openExisting(name: string): Promise<IDBPDatabase<QueueDb> | undefined> {
  const upgrade = { aborted: false };
  try {
    return await openDB<QueueDb>(name, 1, {
      upgrade(_db, oldVersion, _newVersion, transaction) {
        if (oldVersion !== 0) return;
        upgrade.aborted = true;
        // idb's `done` rejects on the abort; nobody else listens, so swallow it here.
        transaction.done.catch(() => undefined);
        transaction.abort();
      },
    });
  } catch (error) {
    if (upgrade.aborted && isAbortError(error)) return undefined;
    throw error;
  }
}

/**
 * Deletes every row of the user's outbox in one transaction, on a connection of
 * its own (never queueFor's cached one). A database or store that does not exist
 * counts as empty and is not created. Rejects when the database cannot be opened.
 */
export async function emptyQueue(userId: string): Promise<void> {
  const db = await openExisting(`veidi-queue-${userId}`);
  if (!db) return;
  try {
    if (db.objectStoreNames.contains(STORE)) await db.clear(STORE);
  } finally {
    db.close();
  }
}
