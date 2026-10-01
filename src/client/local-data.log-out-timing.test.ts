// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  accepting,
  answer,
  freshUser,
  installQueue,
  installRows,
  never,
  quiet,
  SERVER_ERROR,
  SESSION,
  start,
  status,
  stubFetch,
  throwing,
  time,
  useFakeTimers,
} from "@/client/__fixtures__/log-out";
import { prepareLogOut } from "@/client/local-data";
import type * as QueueModule from "@/client/queue";
import { queueFor } from "@/client/queue";
import type { ProgressEvent } from "@/contracts/events";

const getSession = vi.hoisted(() => vi.fn());
vi.mock("./auth-client", () => ({ authClient: { getSession } }));
vi.mock("./queue", async (importActual) => {
  const actual = await importActual<typeof QueueModule>();
  return { ...actual, queueFor: vi.fn(actual.queueFor) };
});

beforeEach(() => {
  getSession.mockReset();
  getSession.mockRejectedValue(new TypeError("offline"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(queueFor).mockReset();
});

describe("prepareLogOut timing and probe", () => {
  describe.each([
    {
      way: "a pending() that rejects",
      readAt: 0,
      setup: () => installQueue(() => Promise.reject(new Error("read failed"))),
    },
    {
      way: "a first read of [] and a re-read that never settles",
      readAt: 500,
      setup: () => {
        const pending = vi.fn().mockResolvedValueOnce([]).mockImplementation(never);
        installQueue(pending as () => Promise<ProgressEvent[]>);
      },
    },
    {
      way: "a queueFor that throws",
      readAt: 0,
      setup: () => {
        vi.mocked(queueFor).mockImplementation(() => {
          throw new Error("no indexedDB");
        });
      },
    },
  ])("an unreadable outbox with no fetch started: $way", ({ readAt, setup }) => {
    beforeEach(() => {
      quiet();
      setup();
      useFakeTimers();
    });

    it.each([
      ["a session", SESSION],
      ["an error result", { data: null, error: { status: 500 } }],
    ])("reports unknown when the probe answers with %s", async (_name, answered) => {
      getSession.mockResolvedValue(answered);
      const server = stubFetch(accepting);
      const deleteDatabase = vi.spyOn(indexedDB, "deleteDatabase");

      const out = start();
      await vi.advanceTimersByTimeAsync(readAt);

      expect(out.result).toEqual({ unsent: "unknown" });
      expect(getSession).toHaveBeenCalledTimes(1);
      expect(server.fn).not.toHaveBeenCalled();
      expect(deleteDatabase).not.toHaveBeenCalled();
    });

    it("reports unreachable when the probe rejects", async () => {
      const out = start();
      await vi.advanceTimersByTimeAsync(readAt);

      expect(out.result).toEqual({ unsent: "unreachable" });
    });

    it("gives up on a probe that never settles 2 s after it was asked", async () => {
      getSession.mockImplementation(never);

      const out = start();
      await vi.advanceTimersByTimeAsync(readAt + 1900);
      expect(out.result).toBeUndefined();

      await vi.advanceTimersByTimeAsync(100);
      expect(out.result).toEqual({ unsent: "unreachable" });
    });
  });

  it("holds the re-read to 0.5 s, apart from the 5 s flush limit", async () => {
    quiet();
    installQueue(vi.fn().mockResolvedValueOnce([]).mockImplementation(never));
    useFakeTimers();
    getSession.mockResolvedValue(SESSION);

    const out = start();
    await vi.advanceTimersByTimeAsync(400);
    expect(out.result).toBeUndefined();

    await vi.advanceTimersByTimeAsync(100);
    expect(out.result).toEqual({ unsent: "unknown" });
  });

  it("probes when a re-read at 0.4 s finds rows with no fetch started: a session gives the counts", async () => {
    installQueue(
      vi
        .fn()
        .mockResolvedValueOnce([])
        .mockImplementation(
          () =>
            new Promise<ProgressEvent[]>((resolve) => {
              setTimeout(() => {
                resolve([answer(1)]);
              }, 400);
            }),
        ),
    );
    useFakeTimers();
    getSession.mockResolvedValue(SESSION);
    const server = stubFetch(accepting);

    const out = start();
    await vi.advanceTimersByTimeAsync(400);

    expect(out.result).toEqual({ unsent: { total: 1, answers: 1 } });
    expect(getSession).toHaveBeenCalledTimes(1);
    expect(server.fn).not.toHaveBeenCalled();
  });

  it("reports unreachable when a re-read at 0.4 s finds rows with no fetch started and the probe rejects", async () => {
    installQueue(
      vi
        .fn()
        .mockResolvedValueOnce([])
        .mockImplementation(
          () =>
            new Promise<ProgressEvent[]>((resolve) => {
              setTimeout(() => {
                resolve([answer(1)]);
              }, 400);
            }),
        ),
    );
    useFakeTimers();

    const out = start();
    await vi.advanceTimersByTimeAsync(400);

    expect(out.result).toEqual({ unsent: "unreachable" });
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  describe("rows that were read once and then fail to read", () => {
    function installReadOnce(): void {
      installQueue(
        vi
          .fn()
          .mockResolvedValueOnce([answer(1), time(2)])
          .mockRejectedValue(new Error("read failed")),
      );
    }

    it("reports unreachable after a throwing fetch with a failing probe", async () => {
      quiet();
      installReadOnce();
      stubFetch(throwing);

      expect(await prepareLogOut(freshUser())).toEqual({ unsent: "unreachable" });
    });

    it("reports unknown after a throwing fetch when the probe answers", async () => {
      quiet();
      installReadOnce();
      stubFetch(throwing);
      getSession.mockResolvedValue(SESSION);

      expect(await prepareLogOut(freshUser())).toEqual({ unsent: "unknown" });
    });

    it("reports unknown after a 503 and never probes", async () => {
      quiet();
      installReadOnce();
      stubFetch(status(503));

      expect(await prepareLogOut(freshUser())).toEqual({ unsent: "unknown" });
      expect(getSession).not.toHaveBeenCalled();
    });
  });

  describe("a pending() that never settles on any call", () => {
    beforeEach(() => {
      quiet();
      installQueue(never);
      useFakeTimers();
    });

    it("reports unknown at 5 s plus the 0.5 s re-read when the probe answers", async () => {
      getSession.mockResolvedValue(SESSION);
      const server = stubFetch(accepting);

      const out = start();
      await vi.advanceTimersByTimeAsync(4900);
      expect(out.result).toBeUndefined();

      await vi.advanceTimersByTimeAsync(600);
      expect(out.result).toEqual({ unsent: "unknown" });
      expect(server.fn).not.toHaveBeenCalled();
      expect(getSession).toHaveBeenCalledTimes(1);
    });

    it("reports unreachable within 7.5 s when the probe never settles", async () => {
      getSession.mockImplementation(never);

      const out = start();
      await vi.advanceTimersByTimeAsync(7400);
      expect(out.result).toBeUndefined();

      await vi.advanceTimersByTimeAsync(100);
      expect(out.result).toEqual({ unsent: "unreachable" });
    });
  });

  describe("a throwing fetch with an answer and a time event left", () => {
    beforeEach(() => {
      quiet();
      installRows([answer(1), time(2)]);
      stubFetch(throwing);
    });

    it.each([
      ["a session", SESSION],
      ["an error result", SERVER_ERROR],
    ])("reports the counts when the probe answers with %s", async (_name, answered) => {
      getSession.mockResolvedValue(answered);

      expect(await prepareLogOut(freshUser())).toEqual({ unsent: { total: 2, answers: 1 } });
    });

    it("reports unreachable when the probe rejects", async () => {
      expect(await prepareLogOut(freshUser())).toEqual({ unsent: "unreachable" });
    });

    it("gives up on a probe that never settles 2 s after it was asked", async () => {
      useFakeTimers();
      getSession.mockImplementation(never);

      const out = start();
      await vi.advanceTimersByTimeAsync(1900);
      expect(out.result).toBeUndefined();

      await vi.advanceTimersByTimeAsync(100);
      expect(out.result).toEqual({ unsent: "unreachable" });
    });

    it("takes a probe that answers at 1.9 s as reachable", async () => {
      useFakeTimers();
      getSession.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(SESSION);
            }, 1900);
          }),
      );

      const out = start();
      await vi.advanceTimersByTimeAsync(1900);

      expect(out.result).toEqual({ unsent: { total: 2, answers: 1 } });
    });
  });

  it("settles within 7.5 s when the re-read, the fetch and the probe all hang", async () => {
    quiet();
    const rows = [answer(1), time(2)];
    installQueue(vi.fn().mockResolvedValueOnce(rows).mockImplementation(never));
    useFakeTimers();
    stubFetch(() => never<Response>());
    getSession.mockImplementation(never);

    const out = start();
    await vi.advanceTimersByTimeAsync(7400);
    expect(out.result).toBeUndefined();

    await vi.advanceTimersByTimeAsync(100);
    expect(out.result).toEqual({ unsent: "unreachable" });
  });
});
