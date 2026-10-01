import { act } from "@testing-library/react";
import { openDB } from "idb";
import { type Mock, vi } from "vitest";

import { lesson } from "@/client/__fixtures__/sync";
import { authClient } from "@/client/auth-client";
import type * as LocalDataModule from "@/client/local-data";
import { clearLocalData, type ClearResult } from "@/client/local-data";
import { queueFor } from "@/client/queue";

export const NO_SESSION = { data: null, error: null };
export const EMPTY_BODY_SESSION = { data: "", error: null };
export const never = () => new Promise<never>(() => undefined);

export function sessionOf(id: string) {
  return { data: { user: { id } }, error: null };
}

let counter = 0;
/** A user id no other test in the file has used, so IndexedDB state never leaks between tests. */
export function freshUser(): string {
  counter += 1;
  return `delete-user-${counter}`;
}

export const replace = vi.fn();
/** What the mocks saw, in order: "clear:<id>" and "replace:<url>". */
export const order: string[] = [];

export const CLEARED: ClearResult = {
  rowsCleared: true,
  settingsCleared: true,
  deleted: Promise.resolve("success"),
  deleteDone: Promise.resolve("success"),
};

export function getSessionMock() {
  const mock: Mock = vi.mocked(authClient.getSession);
  return mock;
}

/** Fresh mocks for one test: clear is a stub that works, and `location.replace` records its call. */
export function resetDelete() {
  localStorage.clear();
  order.length = 0;
  getSessionMock().mockReset();
  replace.mockReset().mockImplementation((url: string) => {
    order.push(`replace:${url}`);
  });
  vi.stubGlobal("location", { replace });
  vi.mocked(clearLocalData)
    .mockReset()
    .mockImplementation((id: string) => {
      order.push(`clear:${id}`);
      return Promise.resolve(CLEARED);
    });
}

/** Makes `clearLocalData` the real one again (it still records its call). */
export async function useRealClear() {
  const actual = await vi.importActual<typeof LocalDataModule>("@/client/local-data");
  vi.mocked(clearLocalData).mockImplementation((id: string) => {
    order.push(`clear:${id}`);
    return actual.clearLocalData(id);
  });
}

/** The answers of getSession in order: the first is the pre-check, the second the probe. */
export function sessions(...answers: (() => Promise<unknown>)[]) {
  for (const answer of answers) getSessionMock().mockImplementationOnce(answer);
  // Past the listed calls a stray one must not hang a test or read as signed out.
  getSessionMock().mockImplementation(() => Promise.reject(new Error("unexpected getSession")));
}

export const value = (v: unknown) => () => Promise.resolve(v);
export const rejects = () => Promise.reject(new Error("offline"));

export const DELETED = () => Promise.resolve(Response.json({ isDeleted: true }));
export const REJECTED_DELETE = () => Promise.reject(new TypeError("offline"));
export const BAD_BODY = () => Promise.resolve(Response.json({ ok: true }));
export const status = (code: number) => () => Promise.resolve(new Response("no", { status: code }));

/** Stubs `fetch` with one answer per call in order; the last answer repeats. */
export function answerDeletes(...answers: (() => Promise<Response>)[]) {
  let call = 0;
  const stub = vi.fn((_url: string, _init?: RequestInit) => {
    const answer = answers[Math.min(call, answers.length - 1)] ?? REJECTED_DELETE;
    call += 1;
    return answer();
  });
  vi.stubGlobal("fetch", stub);
  return stub;
}

export function deleteCalls(stub: ReturnType<typeof answerDeletes>) {
  return stub.mock.calls.filter(
    ([url, init]) => url === "/api/account" && init?.method === "DELETE",
  );
}

export interface Hook {
  result: { current: { onConfirm: () => Promise<boolean> } };
}

/** Starts a confirm under fake timers; `outcome()` is undefined until onConfirm has resolved. */
export function startConfirm(hook: Hook) {
  let result: boolean | undefined;
  void hook.result.current.onConfirm().then((v) => {
    result = v;
  });
  return { outcome: () => result };
}

/** Fake timers (setTimeout only): let pending promises run, or move the clock. */
export function advance(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

export async function seedOutbox(userId: string, count: number) {
  const queue = queueFor(userId);
  for (let i = 0; i < count; i += 1) await queue.enqueue(lesson(i));
}

export async function outboxRows(userId: string) {
  return (await queueFor(userId).pending()).length;
}

/** A second connection that stays open, as another tab's would. */
export function openHeld(userId: string) {
  return openDB(`veidi-queue-${userId}`, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("outbox"))
        db.createObjectStore("outbox", { keyPath: "id" });
    },
  });
}
