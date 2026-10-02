// Helpers for the prepareLogOut tests: events, a stubbed fetch, a mocked queue.
// Only for test files that mock "./queue" with a vi.fn queueFor.
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import { ok } from "@/client/__fixtures__/sync";
import { type LogOutCheck, prepareLogOut } from "@/client/local-data";
import { type EventQueue, queueFor } from "@/client/queue";
import type { ProgressEvent } from "@/contracts/events";

let counter = 0;
export function freshUser(): string {
  counter += 1;
  return `log-out-user-${counter}`;
}

export function answer(n: number): ProgressEvent {
  return {
    id: uuidv7(),
    at: 1_700_000_000_000 + n,
    offsetMin: 180,
    kind: "answer",
    ref: "unit-01-item-01",
    data: { mode: "tiles", result: "ok", rating: 3, ms: 900 },
  };
}

export function time(n: number): ProgressEvent {
  return {
    id: uuidv7(),
    at: 1_700_000_000_000 + n,
    offsetMin: 180,
    kind: "time",
    ref: "session",
    data: { ms: 60_000 },
  };
}

export const never = <T>(): Promise<T> => new Promise<T>(() => undefined);

export interface FetchStub {
  fn: ReturnType<typeof vi.fn>;
  signals: AbortSignal[];
}

/** Stubs the global fetch; `reply` gets the 1-based call number. */
export function stubFetch(reply: (call: number) => Promise<Response>): FetchStub {
  const signals: AbortSignal[] = [];
  let calls = 0;
  const fn = vi.fn((_url: unknown, init?: RequestInit) => {
    calls += 1;
    if (init?.signal) signals.push(init.signal);
    return reply(calls);
  });
  vi.stubGlobal("fetch", fn);
  return { fn, signals };
}

export const throwing = (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"));
export const status = (code: number) => (): Promise<Response> =>
  Promise.resolve(new Response("{}", { status: code }));
export const accepting = (): Promise<Response> => Promise.resolve(ok());

/** A mocked queue whose pending() runs `pending`; queueFor hands it out. */
export function installQueue(pending: () => Promise<ProgressEvent[]>): EventQueue {
  const queue: EventQueue = {
    enqueue: vi.fn().mockResolvedValue(undefined),
    pending: vi.fn(pending),
    ack: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
  };
  vi.mocked(queueFor).mockReturnValue(queue);
  return queue;
}

/** A mocked queue holding rows that ack removes. */
export function installRows(rows: ProgressEvent[]): EventQueue {
  let left = [...rows];
  const queue = installQueue(() => Promise.resolve([...left]));
  queue.ack = vi.fn((ids: readonly string[]) => {
    left = left.filter((row) => !ids.includes(row.id));
    return Promise.resolve();
  });
  return queue;
}

export const useFakeTimers = (): void => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
};

export function start(userId = freshUser()): { result?: LogOutCheck } {
  const out: { result?: LogOutCheck } = {};
  void prepareLogOut(userId).then((result) => {
    out.result = result;
  });
  return out;
}

export const SESSION = { data: { user: { id: "u1" } }, error: null };
export const SERVER_ERROR = { data: null, error: { status: 500 } };

export function quiet(): void {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
}
