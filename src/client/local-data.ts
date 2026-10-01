// What this device keeps for a signed-in learner, before and at log out: what is
// still unsent (prepareLogOut) and clearing the outbox rows and the device
// settings (clearLocalData). Everything is best effort and reported, never
// thrown, so one failing half cannot stop the other.
import { authClient } from "./auth-client";
import { DEVICE_SETTINGS_KEY } from "./device-settings";
import { emptyQueue, type EventQueue, forgetQueue, queueFor } from "./queue";
import { createSync } from "./sync";

const EMPTY_LIMIT_MS = 2000;
const FLUSH_LIMIT_MS = 5000;
const REREAD_LIMIT_MS = 500;
const PROBE_LIMIT_MS = 2000;

/**
 * JSON parser for the session checks that decide "signed out". Better Auth's own parser reads an
 * empty body as null, the same as its real "no session" answer (the JSON `null`), so an empty 200
 * from a proxy or captive portal would look signed out. This one keeps an empty body, or anything
 * that is not JSON, as the text itself, which no check reads as "no session".
 */
export function strictJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    console.warn("A session check answered with a body that is not JSON", error);
    return text;
  }
}

type DeleteEvent = "success" | "error" | "blocked";

export interface ClearResult {
  /** True only when the outbox rows were emptied within the 2 s limit. */
  rowsCleared: boolean;
  /** True only when removing the settings key did not throw. */
  settingsCleared: boolean;
  /** The first event the `deleteDatabase` request fires; "error" also when the call throws. */
  deleted: Promise<DeleteEvent>;
  /** Settles on the request's `success` or `error` only; a `blocked` event does not settle it. */
  deleteDone: Promise<"success" | "error">;
}

function removeSettings(): boolean {
  try {
    localStorage.removeItem(DEVICE_SETTINGS_KEY);
    return true;
  } catch (error) {
    console.warn("Could not remove the device settings", error);
    return false;
  }
}

async function emptyWithinLimit(userId: string): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, EMPTY_LIMIT_MS);
  });
  try {
    return await Promise.race([emptyQueue(userId).then(() => true), limit]);
  } catch (error) {
    console.warn("Could not empty the outbox", error);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// Fired and never awaited: a tab on older code can block a delete for good.
function requestDelete(name: string): Pick<ClearResult, "deleted" | "deleteDone"> {
  let request: IDBOpenDBRequest;
  try {
    request = indexedDB.deleteDatabase(name);
  } catch (error) {
    console.warn("Could not ask for the queue database delete", error);
    return { deleted: Promise.resolve("error"), deleteDone: Promise.resolve("error") };
  }
  const deleted = new Promise<DeleteEvent>((resolve) => {
    for (const type of ["success", "error", "blocked"] as const) {
      request.addEventListener(type, () => {
        resolve(type);
      });
    }
  });
  const deleteDone = new Promise<"success" | "error">((resolve) => {
    for (const type of ["success", "error"] as const) {
      request.addEventListener(type, () => {
        resolve(type);
      });
    }
  });
  return { deleted, deleteDone };
}

/** Removes the device settings and the user's outbox. Always settles within about 2 s, never throws. */
export async function clearLocalData(userId: string): Promise<ClearResult> {
  const settingsCleared = removeSettings();
  const rowsCleared = await emptyWithinLimit(userId);
  forgetQueue(userId);
  return { rowsCleared, settingsCleared, ...requestDelete(`veidi-queue-${userId}`) };
}

type Unsent = { total: number; answers: number } | "unknown" | "unreachable";

export interface LogOutCheck {
  /**
   * Every pending row and the answers among them; "unknown" when the outbox could not
   * be read but the server answers; "unreachable" when nothing is sent and the server
   * does not answer.
   */
  unsent: Unsent;
}

type Settled<T> = { status: "value"; value: T } | { status: "failed" } | { status: "limit" };

/** Never rejects or throws: a rejection is "failed", a promise still open at the limit is "limit". */
async function settleWithin<T>(start: () => Promise<T>, limitMs: number): Promise<Settled<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<Settled<T>>((resolve) => {
    timer = setTimeout(() => {
      resolve({ status: "limit" });
    }, limitMs);
  });
  const outcome = new Promise<T>((resolve) => {
    resolve(start());
  }).then(
    (value): Settled<T> => ({ status: "value", value }),
    (): Settled<T> => ({ status: "failed" }),
  );
  try {
    return await Promise.race([outcome, limit]);
  } finally {
    clearTimeout(timer);
  }
}

function countRows(rows: readonly { kind: string }[]): Unsent {
  return { total: rows.length, answers: rows.filter((row) => row.kind === "answer").length };
}

/**
 * Sends what is pending, then says what is still unsent. Settles within 7.5 s (5 s
 * flush, 0.5 s re-read, 2 s probe) and never throws; clears nothing itself.
 * The server is probed when rows are left (or unreadable) and a request was sent but got
 * no response, or when the outbox is unreadable and nothing was sent. Counts read with no
 * request started are returned as they are.
 */
export async function prepareLogOut(userId: string): Promise<LogOutCheck> {
  // The state of the last wrapped fetch call: no call, still open, a response, or a rejection.
  const last: { call: "none" | "open" | "response" | "rejected" } = { call: "none" };
  const wrapped: typeof fetch = async (...args) => {
    last.call = "open";
    try {
      const response = await fetch(...args);
      last.call = "response";
      return response;
    } catch (error) {
      last.call = "rejected";
      throw error;
    }
  };

  let queue: EventQueue | undefined;
  try {
    queue = queueFor(userId);
    // One-shot engine: never started, so no retry timer outlives the call.
    const sync = createSync({ queue, userId, fetch: wrapped });
    const flushed = await settleWithin(() => sync.flush(), FLUSH_LIMIT_MS);
    if (flushed.status === "limit") sync.stop();
  } catch (error) {
    console.warn("Log out flush failed", error);
  }

  // The engine falls back to an empty snapshot when a read fails, so ask the queue itself.
  let unsent: Unsent = "unknown";
  if (queue) {
    const read = await settleWithin(() => queue.pending(), REREAD_LIMIT_MS);
    if (read.status === "value") unsent = countRows(read.value);
  }

  if (typeof unsent !== "string" && unsent.total === 0) return { unsent };
  if (last.call === "response") return { unsent };
  // Counts read with nothing sent say nothing about the server: return them as they are.
  if (last.call === "none" && unsent !== "unknown") return { unsent };
  const probe = await settleWithin(() => authClient.getSession(), PROBE_LIMIT_MS);
  return { unsent: probe.status === "value" ? unsent : "unreachable" };
}
