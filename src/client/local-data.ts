// Clears what this device keeps for a signed-in learner: the outbox rows and the
// device settings. Every half is best effort and reported, never thrown, so one
// failing half cannot stop the other.
import { DEVICE_SETTINGS_KEY } from "./device-settings";
import { emptyQueue, forgetQueue } from "./queue";

const EMPTY_LIMIT_MS = 2000;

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
