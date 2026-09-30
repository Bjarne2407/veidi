// The outbox: events not yet acknowledged by the server, kept in IndexedDB so
// they survive reloads and offline use. Keyed by event id, so enqueueing the
// same event twice keeps one row. Rows are validated on read.
import { type DBSchema, type IDBPDatabase, openDB } from "idb";

import { eventSchema, type ProgressEvent } from "@/contracts/events";

const DEFAULT_DB_NAME = "veidi-queue";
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

/** Opens the queue database. Pass a name to get an isolated database (tests). */
export function openQueue(name: string = DEFAULT_DB_NAME): EventQueue {
  const dbPromise: Promise<IDBPDatabase<QueueDb>> = openDB<QueueDb>(name, 1, {
    upgrade(db) {
      db.createObjectStore(STORE, { keyPath: "id" });
    },
  });

  return {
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
      void dbPromise.then((db) => {
        db.close();
      });
    },
  };
}

let shared: EventQueue | undefined;

/** The app's one queue, opened on first use in the browser. */
export function queue(): EventQueue {
  shared ??= openQueue();
  return shared;
}
