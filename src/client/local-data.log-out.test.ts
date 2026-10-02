// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  accepting,
  answer,
  freshUser,
  installRows,
  never,
  quiet,
  start,
  status,
  stubFetch,
  throwing,
  time,
  useFakeTimers,
} from "@/client/__fixtures__/log-out";
import { lesson, ok } from "@/client/__fixtures__/sync";
import { prepareLogOut } from "@/client/local-data";
import type * as QueueModule from "@/client/queue";
import { queueFor } from "@/client/queue";
import { MAX_EVENTS_PER_BATCH } from "@/contracts/api";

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

describe("prepareLogOut", () => {
  async function queueAnswerAndTime(userId: string): Promise<void> {
    const queue = queueFor(userId);
    await queue.enqueue(answer(1));
    await queue.enqueue(time(2));
  }

  it("sends what is pending to an accepting server and reports nothing unsent", async () => {
    const userId = freshUser();
    await queueAnswerAndTime(userId);
    const server = stubFetch(accepting);

    const check = await prepareLogOut(userId);

    expect(server.fn).toHaveBeenCalledTimes(1);
    expect(check).toEqual({ unsent: { total: 0, answers: 0 } });
  });

  it.each([503, 401, 409])(
    "counts the rows still unsent after a %i and never probes the server",
    async (code) => {
      quiet();
      const userId = freshUser();
      await queueAnswerAndTime(userId);
      stubFetch(status(code));
      const deleteDatabase = vi.spyOn(indexedDB, "deleteDatabase");

      const check = await prepareLogOut(userId);

      expect(check).toEqual({ unsent: { total: 2, answers: 1 } });
      expect(await queueFor(userId).pending()).toHaveLength(2);
      expect(getSession).not.toHaveBeenCalled();
      expect(deleteDatabase).not.toHaveBeenCalled();
    },
  );

  it("reports unreachable for a throwing fetch with rows left and a failing probe", async () => {
    quiet();
    const userId = freshUser();
    await queueAnswerAndTime(userId);
    stubFetch(throwing);

    const check = await prepareLogOut(userId);

    expect(check).toEqual({ unsent: "unreachable" });
    expect(await queueFor(userId).pending()).toHaveLength(2);
  });

  it("counts every event kind and only the answers among them", async () => {
    quiet();
    const userId = freshUser();
    const queue = queueFor(userId);
    await queue.enqueue(lesson(1));
    await queue.enqueue(answer(2));
    await queue.enqueue(time(3));
    stubFetch(status(503));

    expect(await prepareLogOut(userId)).toEqual({ unsent: { total: 3, answers: 1 } });
    expect(getSession).not.toHaveBeenCalled();
  });

  it("counts a lone time event as one unsent event and no answers", async () => {
    quiet();
    const userId = freshUser();
    await queueFor(userId).enqueue(time(1));
    stubFetch(status(503));

    expect(await prepareLogOut(userId)).toEqual({ unsent: { total: 1, answers: 0 } });
    expect(getSession).not.toHaveBeenCalled();
  });

  it("reports nothing unsent for an empty outbox without a fetch or a probe", async () => {
    const server = stubFetch(throwing);

    expect(await prepareLogOut(freshUser())).toEqual({ unsent: { total: 0, answers: 0 } });
    expect(server.fn).not.toHaveBeenCalled();
    expect(getSession).not.toHaveBeenCalled();
  });

  it("gives up on a fetch that never settles at 5 s, aborts it and reports unreachable", async () => {
    quiet();
    installRows([answer(1)]);
    useFakeTimers();
    const server = stubFetch(() => never<Response>());

    const out = start();
    await vi.advanceTimersByTimeAsync(4900);
    expect(out.result).toBeUndefined();
    expect(server.signals[0]?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(600);
    expect(out.result).toEqual({ unsent: "unreachable" });
    expect(server.signals[0]?.aborted).toBe(true);
  });

  it("takes a fetch that resolves at 4.9 s as sent and leaves the signal alone", async () => {
    installRows([answer(1)]);
    useFakeTimers();
    const server = stubFetch(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => {
            resolve(ok());
          }, 4900);
        }),
    );

    const out = start();
    await vi.advanceTimersByTimeAsync(4900);

    expect(out.result).toEqual({ unsent: { total: 0, answers: 0 } });
    expect(server.signals[0]?.aborted).toBe(false);
  });

  it("reads the last fetch call: a first batch that got a 200 and a second that throws is unreachable", async () => {
    quiet();
    const userId = freshUser();
    const queue = queueFor(userId);
    for (let i = 0; i < MAX_EVENTS_PER_BATCH + 1; i += 1) await queue.enqueue(lesson(i));
    const server = stubFetch((call) => (call === 1 ? accepting() : throwing()));

    const check = await prepareLogOut(userId);

    expect(check).toEqual({ unsent: "unreachable" });
    expect(server.fn).toHaveBeenCalledTimes(2);
    expect(await queue.pending()).toHaveLength(1);
  });

  it("leaves every request signal alone when each call gets a 200", async () => {
    const userId = freshUser();
    const queue = queueFor(userId);
    for (let i = 0; i < MAX_EVENTS_PER_BATCH + 1; i += 1) await queue.enqueue(lesson(i));
    const server = stubFetch(accepting);

    const check = await prepareLogOut(userId);

    expect(check).toEqual({ unsent: { total: 0, answers: 0 } });
    expect(server.signals).toHaveLength(2);
    expect(server.signals.every((signal) => !signal.aborted)).toBe(true);
  });
});
