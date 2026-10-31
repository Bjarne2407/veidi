import type { Locator, Page, Route } from "@playwright/test";

import { answerOneCard, count, EMAIL, signIn } from "./client-cleanup";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";

declare global {
  interface Window {
    /** Set on home once it has loaded; a full page load would drop it. */
    __veidiMarker?: string;
    /** Set by the observer below when the Loading skeleton is added to the page. */
    __skeletonSeen?: boolean;
  }
}

// Runs in the page before the app: flags any Loading skeleton (src/components/settings/
// loading-skeleton.tsx) the moment it is added, however briefly it stays.
function watchForSkeleton(): void {
  const isSkeleton = (node: Node): boolean =>
    node instanceof Element &&
    (node.matches('[role="status"][aria-label="Loading"]') ||
      node.querySelector('[role="status"][aria-label="Loading"]') !== null);
  new MutationObserver((records) => {
    for (const record of records) {
      if ([...record.addedNodes].some(isSkeleton)) window.__skeletonSeen = true;
    }
  }).observe(document, { childList: true, subtree: true });
}

// Every GET /api/events of the page: how many were sent since the last reset, and how many are
// still unanswered.
function eventsReads(page: Page): { sent: () => number; open: () => number; reset: () => void } {
  let sent = 0;
  let open = 0;
  const isRead = (method: string, url: string): boolean =>
    method === "GET" && new URL(url).pathname === "/api/events";
  page.on("request", (request) => {
    if (!isRead(request.method(), request.url())) return;
    sent++;
    open++;
  });
  const done = (request: { method: () => string; url: () => string }): void => {
    if (isRead(request.method(), request.url())) open--;
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  return {
    sent: () => sent,
    open: () => open,
    reset: () => {
      sent = 0;
    },
  };
}

// The cold load's event read is held a moment, so its skeleton (shown after 300 ms) must appear.
async function holdRead(route: Route): Promise<void> {
  if (route.request().method() !== "GET") {
    await route.fallback();
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  await route.fallback();
}

test("moving between home, Progress and Settings draws each screen at once without a reload", async ({
  page,
}) => {
  await freshDatabase();
  // A learner with progress on the server, so home shows the app bar.
  const userId = await signIn(page, EMAIL);
  await answerOneCard(page);
  await expect.poll(async () => (await count(page, userId)).total).toBe(0);

  await page.addInitScript(watchForSkeleton);
  await page.route("**/api/events", holdRead);
  await page.goto("/");
  const home = page.getByRole("heading", { name: "Tere tagasi!" });
  await expect(home).toBeVisible();
  // The observer sees a skeleton: the cold load showed one.
  expect(await page.evaluate(() => window.__skeletonSeen)).toBe(true);
  await page.unroute("**/api/events", holdRead);
  await page.waitForLoadState("networkidle");

  const reads = eventsReads(page);
  await page.evaluate(() => {
    window.__veidiMarker = "home";
    window.__skeletonSeen = false;
  });

  // `reads`: the background reads each screen sends. Home and Progress refresh the progress
  // once; Settings shows no progress and reads none.
  const steps: { tap: Locator; heading: Locator; reads: number }[] = [
    {
      tap: page.getByRole("link", { name: "Progress" }),
      heading: page.getByRole("heading", { name: "Progress", level: 1 }),
      reads: 1,
    },
    { tap: page.getByRole("link", { name: "Back" }), heading: home, reads: 1 },
    {
      tap: page.getByRole("link", { name: "Settings" }),
      heading: page.getByRole("heading", { name: "Settings", level: 1 }),
      reads: 0,
    },
    { tap: page.getByRole("link", { name: "Back" }), heading: home, reads: 1 },
  ];
  for (const step of steps) {
    reads.reset();
    await step.tap.click();
    await expect(step.heading).toBeVisible();
    // The screen draws from memory before its read is sent: the read waits for the outbox in
    // IndexedDB. Wait for it here, or a slow one (WebKit) is counted in the next step.
    await expect
      .poll(() => ({ sent: reads.sent(), open: reads.open() }))
      .toEqual({ sent: step.reads, open: 0 });
    test.info().annotations.push({ type: "events reads", description: String(reads.sent()) });
    expect(await page.evaluate(() => window.__veidiMarker)).toBe("home");
  }
  expect(await page.evaluate(() => window.__skeletonSeen)).toBe(false);
});
