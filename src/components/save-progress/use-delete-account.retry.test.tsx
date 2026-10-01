// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as LocalDataModule from "@/client/local-data";
import { clearLocalData } from "@/client/local-data";

import { useDeleteAccount } from "./use-delete-account";
import {
  advance,
  answerDeletes,
  deleteCalls,
  freshUser,
  never,
  NO_SESSION,
  order,
  outboxRows,
  REJECTED_DELETE,
  rejects,
  replace,
  resetDelete,
  seedOutbox,
  sessionOf,
  sessions,
  startConfirm,
  status,
  value,
} from "./use-delete-account.fixtures";

vi.mock("@/client/auth-client", () => ({ authClient: { getSession: vi.fn() } }));
vi.mock("@/client/local-data", async (importActual) => {
  const actual = await importActual<typeof LocalDataModule>();
  return { ...actual, clearLocalData: vi.fn(actual.clearLocalData) };
});

let user: string;
let other: string;

beforeEach(() => {
  user = freshUser();
  other = `${user}-u2`;
  resetDelete();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const mount = () => renderHook(() => useDeleteAccount(user));

/** The three reads of the second confirm that count as "no longer this user's session". */
const SECOND_PRECHECKS = [
  ["signed out", () => value(NO_SESSION)],
  ["a session for another user", () => value(sessionOf(other))],
] as const;

describe("the retry after a lost answer", () => {
  describe.each([
    ["the probe returning this user's session", () => value(sessionOf(user)), false],
    ["the probe rejecting", () => rejects, false],
    ["the probe never settling", () => never, true],
  ])("after a rejecting DELETE with %s", (_n, probe, hangs) => {
    it.each(SECOND_PRECHECKS)(
      "clears the device and reloads when the next pre-check reads %s, with no second DELETE",
      async (_p, second) => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        sessions(value(sessionOf(user)), probe(), second());
        const fetchStub = answerDeletes(REJECTED_DELETE);
        const hook = mount();
        const first = startConfirm(hook);
        await advance(hangs ? 5001 : 0);
        expect(first.outcome()).toBe(false);
        expect(replace).not.toHaveBeenCalled();

        const retry = startConfirm(hook);
        await advance(0);
        expect(retry.outcome()).toBe(true);
        expect(deleteCalls(fetchStub)).toHaveLength(1);
        expect(order).toEqual([`clear:${user}`, "replace:/"]);
      },
    );
  });
});

describe("what does not set the ref", () => {
  const FIRSTS = [
    ["a DELETE answering 401", () => status(401), () => value(sessionOf(user)), 1],
    ["a DELETE answering 500", () => status(500), () => value(sessionOf(user)), 1],
    [
      "a failed pre-check",
      () => status(200),
      () => value({ data: null, error: { status: 500 } }),
      0,
    ],
  ] as const;

  it.each(FIRSTS)(
    "after %s, a signed-out pre-check is a failed delete",
    async (_n, del, pre, sent) => {
      sessions(pre(), value(NO_SESSION));
      const fetchStub = answerDeletes(del());
      const hook = mount();
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      expect(deleteCalls(fetchStub)).toHaveLength(sent);
      expect(clearLocalData).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    },
  );

  it.each(FIRSTS)(
    "after %s, another user's session is the plain reload and the rows stay",
    async (_n, del, pre) => {
      await seedOutbox(user, 2);
      sessions(pre(), value(sessionOf(other)));
      answerDeletes(del());
      const hook = mount();
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      await expect(hook.result.current.onConfirm()).resolves.toBe(true);
      expect(clearLocalData).not.toHaveBeenCalled();
      expect(replace).toHaveBeenCalledTimes(1);
      expect(await outboxRows(user)).toBe(2);
    },
  );
});

describe("a refused DELETE resets the ref", () => {
  it.each(SECOND_PRECHECKS)(
    "makes the third confirm a failed delete or plain reload (%s), never a clear",
    async (name, third) => {
      sessions(value(sessionOf(user)), value(sessionOf(user)), value(sessionOf(user)), third());
      answerDeletes(REJECTED_DELETE, status(500));
      const hook = mount();
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      const expected = name === "signed out" ? false : true;
      await expect(hook.result.current.onConfirm()).resolves.toBe(expected);
      expect(clearLocalData).not.toHaveBeenCalled();
      expect(replace).toHaveBeenCalledTimes(expected ? 1 : 0);
    },
  );

  it.each(SECOND_PRECHECKS)(
    "keeps the ref set when the second DELETE also gets no answer, so the third confirm clears (%s)",
    async (_n, third) => {
      sessions(
        value(sessionOf(user)),
        value(sessionOf(user)),
        value(sessionOf(user)),
        value(sessionOf(user)),
        third(),
      );
      answerDeletes(REJECTED_DELETE);
      const hook = mount();
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      await expect(hook.result.current.onConfirm()).resolves.toBe(false);
      await expect(hook.result.current.onConfirm()).resolves.toBe(true);
      expect(order).toEqual([`clear:${user}`, "replace:/"]);
    },
  );
});
