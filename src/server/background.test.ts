import { getCloudflareContext } from "@opennextjs/cloudflare";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { flushBackground, runInBackground } from "@/server/background";

vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: vi.fn() }));

type CloudflareContext = ReturnType<typeof getCloudflareContext>;

// Lets the microtasks of already settled promises run.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("runInBackground", () => {
  const errors = vi.fn();

  beforeEach(() => {
    errors.mockReset();
    vi.spyOn(console, "error").mockImplementation(errors);
    // As outside a Worker request: the real one throws there.
    vi.mocked(getCloudflareContext).mockReset();
    vi.mocked(getCloudflareContext).mockImplementation(() => {
      throw new Error("no Worker request");
    });
  });

  afterEach(async () => {
    await flushBackground();
    vi.restoreAllMocks();
  });

  describe("in a Worker request", () => {
    const waitUntil = vi.fn();

    beforeEach(() => {
      waitUntil.mockReset();
      vi.mocked(getCloudflareContext).mockReturnValue({
        ctx: { waitUntil },
      } as unknown as CloudflareContext);
    });

    it("hands the promise to the request's waitUntil and does not track it", async () => {
      // Never settles: a tracked one would keep flushBackground waiting.
      runInBackground(new Promise<void>(() => undefined));
      expect(waitUntil).toHaveBeenCalledTimes(1);
      expect(waitUntil.mock.calls[0]?.[0]).toBeInstanceOf(Promise);
      const flushed = vi.fn();
      void flushBackground().then(flushed);
      await settle();
      expect(flushed).toHaveBeenCalledTimes(1);
    });

    it("gives waitUntil a promise that logs a failure with its reason and does not reject", async () => {
      runInBackground(Promise.reject(new Error("Brevo is down")));
      await expect(waitUntil.mock.calls[0]?.[0]).resolves.toBeUndefined();
      expect(errors.mock.calls).toEqual([
        ["[background] task failed", { reason: "Brevo is down" }],
      ]);
    });
  });

  describe("outside a Worker request", () => {
    it("tracks the promise, and flushBackground waits until it settles", async () => {
      let finish = (): void => undefined;
      const done = vi.fn();
      runInBackground(
        new Promise<void>((resolve) => {
          finish = resolve;
        }).then(done),
      );
      const flushed = vi.fn();
      const flushing = flushBackground().then(flushed);
      await settle();
      expect(flushed).not.toHaveBeenCalled();

      finish();
      await flushing;
      expect(done).toHaveBeenCalledTimes(1);
      expect(flushed).toHaveBeenCalledTimes(1);
    });

    it("logs a failing promise with its reason and never throws it", async () => {
      runInBackground(Promise.reject(new Error("Brevo is down")));
      await expect(flushBackground()).resolves.toBeUndefined();
      expect(errors.mock.calls).toEqual([
        ["[background] task failed", { reason: "Brevo is down" }],
      ]);
    });

    it("forgets a promise once it has settled", async () => {
      runInBackground(Promise.resolve());
      await flushBackground();
      const flushed = vi.fn();
      void flushBackground().then(flushed);
      await settle();
      expect(flushed).toHaveBeenCalledTimes(1);
    });

    it("waits for a promise that is added while it flushes", async () => {
      const second = vi.fn();
      runInBackground(
        Promise.resolve().then(() => {
          runInBackground(settle().then(second));
        }),
      );
      await flushBackground();
      expect(second).toHaveBeenCalledTimes(1);
    });
  });
});
