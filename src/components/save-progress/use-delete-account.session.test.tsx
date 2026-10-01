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
  DELETED,
  EMPTY_BODY_SESSION,
  freshUser,
  never,
  NO_SESSION,
  outboxRows,
  replace,
  resetDelete,
  seedOutbox,
  sessionOf,
  sessions,
  startConfirm,
  value,
} from "./use-delete-account.fixtures";

vi.mock("@/client/auth-client", () => ({ authClient: { getSession: vi.fn() } }));
vi.mock("@/client/local-data", async (importActual) => {
  const actual = await importActual<typeof LocalDataModule>();
  return { ...actual, clearLocalData: vi.fn(actual.clearLocalData) };
});

let user: string;

beforeEach(() => {
  user = freshUser();
  resetDelete();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const mount = () => renderHook(() => useDeleteAccount(user));

describe("the session pre-check", () => {
  it("reloads without a DELETE or a clear when another user's session is there, and leaves this user's outbox on the device (accepted residual)", async () => {
    await seedOutbox(user, 2);
    sessions(value(sessionOf(`${user}-u2`)));
    const fetchStub = answerDeletes(DELETED);
    await expect(mount().result.current.onConfirm()).resolves.toBe(true);
    expect(deleteCalls(fetchStub)).toHaveLength(0);
    expect(clearLocalData).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/");
    expect(await outboxRows(user)).toBe(2);
  });

  it("fails the delete when signed out: nothing sent, nothing cleared, no reload, rows kept", async () => {
    await seedOutbox(user, 2);
    sessions(value(NO_SESSION));
    const fetchStub = answerDeletes(DELETED);
    await expect(mount().result.current.onConfirm()).resolves.toBe(false);
    expect(deleteCalls(fetchStub)).toHaveLength(0);
    expect(clearLocalData).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(await outboxRows(user)).toBe(2);
  });

  it.each([
    ["an error", value({ data: null, error: { status: 500 } })],
    ["a rejection", () => Promise.reject(new Error("offline"))],
    ["an html string", value({ data: "<html>oops</html>", error: null })],
    ["an empty-body string", value(EMPTY_BODY_SESSION)],
    ["a user without an id", value({ data: { user: {} }, error: null })],
    ["a user with an empty id", value({ data: { user: { id: "" } }, error: null })],
  ])("fails the delete when the check returns %s", async (_n, answer) => {
    sessions(answer);
    const fetchStub = answerDeletes(DELETED);
    await expect(mount().result.current.onConfirm()).resolves.toBe(false);
    expect(deleteCalls(fetchStub)).toHaveLength(0);
    expect(clearLocalData).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("sends the DELETE when the session is this user's", async () => {
    sessions(value(sessionOf(user)));
    const fetchStub = answerDeletes(DELETED);
    await mount().result.current.onConfirm();
    expect(deleteCalls(fetchStub)).toHaveLength(1);
  });

  describe("the 5 s limit", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    });

    it("sends nothing and shows no failure at 4.9 s, the failure right after 5 s", async () => {
      sessions(never);
      const fetchStub = answerDeletes(DELETED);
      const confirm = startConfirm(mount());
      await advance(4900);
      expect(confirm.outcome()).toBeUndefined();
      expect(deleteCalls(fetchStub)).toHaveLength(0);
      await advance(101);
      expect(confirm.outcome()).toBe(false);
      expect(deleteCalls(fetchStub)).toHaveLength(0);
      expect(clearLocalData).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    });

    it("sends the DELETE when this user's session arrives at 4.9 s", async () => {
      const late = () =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve(sessionOf(user));
          }, 4900);
        });
      sessions(late);
      const fetchStub = answerDeletes(DELETED);
      startConfirm(mount());
      await advance(4899);
      expect(deleteCalls(fetchStub)).toHaveLength(0);
      await advance(2);
      expect(deleteCalls(fetchStub)).toHaveLength(1);
    });
  });
});
