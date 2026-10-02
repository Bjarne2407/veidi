// Work that may finish after the response, such as a mail. On Workers a promise
// nobody waits for can be dropped once the response is out, so it goes to the
// request's waitUntil. Elsewhere (next dev, tests) it is tracked here until it
// settles. A failure is logged with its reason and never reaches the client.
import { getCloudflareContext } from "@opennextjs/cloudflare";

import { failureReason } from "@/server/failure-reason";

// The part of the Worker's ExecutionContext used here. Its global type comes
// with the Workers types, which this project does not load.
interface RequestLifetime {
  waitUntil(promise: Promise<unknown>): void;
}

const tracked = new Set<Promise<void>>();

function track(task: Promise<void>): void {
  tracked.add(task);
  void task.then(() => tracked.delete(task));
}

export function runInBackground(promise: Promise<unknown>): void {
  const task = promise.then(
    () => undefined,
    (error: unknown) => {
      console.error("[background] task failed", { reason: failureReason(error) });
    },
  );
  try {
    getCloudflareContext<Record<string, unknown>, RequestLifetime>().ctx.waitUntil(task);
  } catch {
    // Not in a Worker request: getCloudflareContext throws when there is none.
    track(task);
  }
}

// Waits for the tracked promises, also ones added meanwhile. For tests: on
// Workers nothing is tracked.
export async function flushBackground(): Promise<void> {
  while (tracked.size > 0) await Promise.all(tracked);
}
