// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEVICE_SETTINGS_KEY } from "@/client/device-settings";
import type * as LocalDataModule from "@/client/local-data";
import { clearLocalData, type ClearResult, strictJson } from "@/client/local-data";
import type * as QueueModule from "@/client/queue";
import { emptyQueue } from "@/client/queue";

import { useDeleteAccount } from "./use-delete-account";
import {
  advance,
  answerDeletes,
  BAD_BODY,
  CLEARED,
  deleteCalls,
  DELETED,
  EMPTY_BODY_SESSION,
  freshUser,
  getSessionMock,
  never,
  NO_SESSION,
  openHeld,
  order,
  REJECTED_DELETE,
  rejects,
  replace,
  resetDelete,
  seedOutbox,
  sessionOf,
  sessions,
  startConfirm,
  status,
  useRealClear,
  value,
} from "./use-delete-account.fixtures";

vi.mock("@/client/auth-client", () => ({ authClient: { getSession: vi.fn() } }));
vi.mock("@/client/local-data", async (importActual) => {
  const actual = await importActual<typeof LocalDataModule>();
  return { ...actual, clearLocalData: vi.fn(actual.clearLocalData) };
});
vi.mock("@/client/queue", async (importActual) => {
  const actual = await importActual<typeof QueueModule>();
  return { ...actual, emptyQueue: vi.fn(actual.emptyQueue) };
});

let user: string;

beforeEach(() => {
  user = freshUser();
  resetDelete();
  vi.mocked(emptyQueue).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const mount = () => renderHook(() => useDeleteAccount(user));
const noClearNoReload = () => {
  expect(clearLocalData).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
};

describe("useDeleteAccount", () => {
  it("starts closed and opens on request", () => {
    const { result } = mount();
    expect(result.current.open).toBe(false);
    act(() => {
      result.current.setOpen(true);
    });
    expect(result.current.open).toBe(true);
  });

  it("clears this device and then replaces the page with / after the account is deleted", async () => {
    sessions(value(sessionOf(user)));
    const fetchStub = answerDeletes(DELETED);
    await expect(mount().result.current.onConfirm()).resolves.toBe(true);
    expect(deleteCalls(fetchStub)).toHaveLength(1);
    expect(getSessionMock()).toHaveBeenCalledTimes(1);
    expect(clearLocalData).toHaveBeenCalledWith(user);
    expect(order).toEqual([`clear:${user}`, "replace:/"]);
  });
});

const PROBES = [
  ["a session for this user", () => value(sessionOf(user))],
  ["an error", () => value({ data: null, error: { status: 500 } })],
  ["a rejection", () => rejects],
  ["an empty-body string", () => value(EMPTY_BODY_SESSION)],
  ["an html string", () => value({ data: "<html>oops</html>", error: null })],
  ["a user without an id", () => value({ data: { user: {} }, error: null })],
] as const;

describe("a DELETE that gets no answer, then the probe", () => {
  describe.each([
    ["a rejecting fetch", REJECTED_DELETE],
    ["a 200 whose body does not parse", BAD_BODY],
  ])("with %s", (_name, answer) => {
    it.each(PROBES)("fails the delete when the probe returns %s", async (_p, probe) => {
      sessions(value(sessionOf(user)), probe());
      answerDeletes(answer);
      await expect(mount().result.current.onConfirm()).resolves.toBe(false);
      expect(getSessionMock()).toHaveBeenCalledTimes(2);
      noClearNoReload();
    });

    it("clears and reloads when the probe returns no session", async () => {
      sessions(value(sessionOf(user)), value(NO_SESSION));
      answerDeletes(answer);
      await expect(mount().result.current.onConfirm()).resolves.toBe(true);
      expect(order).toEqual([`clear:${user}`, "replace:/"]);
    });

    it("clears and reloads when the probe returns a session for another user", async () => {
      sessions(value(sessionOf(user)), value(sessionOf(`${user}-u2`)));
      answerDeletes(answer);
      await expect(mount().result.current.onConfirm()).resolves.toBe(true);
      expect(order).toEqual([`clear:${user}`, "replace:/"]);
    });
  });

  it("asks the pre-check and the probe with the strict session parser", async () => {
    sessions(value(sessionOf(user)), value(NO_SESSION));
    answerDeletes(REJECTED_DELETE);
    await mount().result.current.onConfirm();
    expect(getSessionMock()).toHaveBeenCalledTimes(2);
    const strict = { fetchOptions: { jsonParser: strictJson } };
    expect(getSessionMock()).toHaveBeenNthCalledWith(1, strict);
    expect(getSessionMock()).toHaveBeenNthCalledWith(2, strict);
  });

  it("clears and reloads on a lost answer with no session, the accepted limit", async () => {
    sessions(value(sessionOf(user)), value(NO_SESSION));
    answerDeletes(REJECTED_DELETE);
    await expect(mount().result.current.onConfirm()).resolves.toBe(true);
    expect(clearLocalData).toHaveBeenCalledWith(user);
    expect(replace).toHaveBeenCalledWith("/");
  });
});

describe("a refused DELETE", () => {
  it.each([401, 429, 500])("fails on a %s and never asks the session again", async (code) => {
    sessions(value(sessionOf(user)), value(NO_SESSION));
    answerDeletes(status(code));
    await expect(mount().result.current.onConfirm()).resolves.toBe(false);
    expect(getSessionMock()).toHaveBeenCalledTimes(1);
    noClearNoReload();
  });
});

describe("the probe's 5 s limit", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  it("shows no failure and clears nothing at 4.9 s, the failure right after 5 s", async () => {
    sessions(value(sessionOf(user)), never);
    answerDeletes(REJECTED_DELETE);
    const confirm = startConfirm(mount());
    await advance(4900);
    expect(confirm.outcome()).toBeUndefined();
    noClearNoReload();
    await advance(101);
    expect(confirm.outcome()).toBe(false);
    noClearNoReload();
  });

  it("clears and reloads when the probe resolves no session at 4.9 s", async () => {
    const late = () =>
      new Promise((resolve) => {
        setTimeout(() => {
          resolve(NO_SESSION);
        }, 4900);
      });
    sessions(value(sessionOf(user)), late);
    answerDeletes(REJECTED_DELETE);
    const confirm = startConfirm(mount());
    await advance(4899);
    expect(confirm.outcome()).toBeUndefined();
    await advance(2);
    expect(confirm.outcome()).toBe(true);
    expect(order).toEqual([`clear:${user}`, "replace:/"]);
  });
});

function cleared(
  deleteDone: ClearResult["deleteDone"],
  deleted: Awaited<ClearResult["deleted"]> = "success",
): ClearResult {
  return {
    rowsCleared: false,
    settingsCleared: true,
    deleted: Promise.resolve(deleted),
    deleteDone,
  };
}
const after = (ms: number) =>
  new Promise<"success">((resolve) => {
    setTimeout(() => {
      resolve("success");
    }, ms);
  });

describe("the wait for the database delete", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    sessions(value(sessionOf(user)));
    answerDeletes(DELETED);
  });

  it.each([
    ["success", "success"],
    ["blocked", "blocked"],
  ] as const)("waits for deleteDone before the reload (deleted: %s)", async (_n, deleted) => {
    vi.mocked(clearLocalData).mockImplementation(() =>
      Promise.resolve(cleared(after(300), deleted)),
    );
    startConfirm(mount());
    await advance(299);
    expect(replace).not.toHaveBeenCalled();
    await advance(2);
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("reloads after 1 s when deleteDone never settles", async () => {
    vi.mocked(clearLocalData).mockImplementation(() => Promise.resolve(cleared(never())));
    startConfirm(mount());
    await advance(900);
    expect(replace).not.toHaveBeenCalled();
    await advance(200);
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("reloads without waiting on deleteDone when the rows are cleared", async () => {
    vi.mocked(clearLocalData).mockImplementation(() =>
      Promise.resolve({ ...CLEARED, deleteDone: never() }),
    );
    startConfirm(mount());
    await advance(0);
    expect(replace).toHaveBeenCalledWith("/");
  });
});

describe("the real clearLocalData", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    sessions(value(sessionOf(user)));
    answerDeletes(DELETED);
    await useRealClear();
  });

  it("has emptied the rows and the settings by the time the reload is asked for, with a connection held open", async () => {
    await seedOutbox(user, 2);
    const held = await openHeld(user);
    localStorage.setItem(DEVICE_SETTINGS_KEY, "{}");
    let afterReload: Promise<[number, string | null]> | undefined;
    replace.mockImplementation(() => {
      // location.replace is synchronous: read at once, through the connection still held open.
      const settings = localStorage.getItem(DEVICE_SETTINGS_KEY);
      afterReload = held.count("outbox").then((rows) => [rows, settings]);
    });
    const confirm = startConfirm(mount());
    // fake-indexeddb runs on real setImmediate ticks the fake clock does not drive.
    for (let tick = 0; tick < 50; tick += 1) {
      await new Promise((resolve) => setImmediate(resolve));
      await advance(0);
    }
    // The held connection blocks the database delete, so the hook waits out its 1 s.
    await advance(1001);
    expect(confirm.outcome()).toBe(true);
    expect(await afterReload).toEqual([0, null]);
    held.close();
  });

  it("still reloads within 3 s when emptying the outbox never settles", async () => {
    vi.mocked(emptyQueue).mockImplementation(never);
    startConfirm(mount());
    await advance(1900);
    expect(replace).not.toHaveBeenCalled();
    await advance(1200);
    expect(replace).toHaveBeenCalledWith("/");
  });
});
