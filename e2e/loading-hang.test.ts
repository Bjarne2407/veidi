import { expect, type Page, type Request, test } from "@playwright/test";

import { freshDatabase } from "./database";
import { answerCard, currentStep, nextCard } from "./session";

// A page stuck on its Loading skeleton fails here, well before the test's own timeout.
const LOADED_WITHIN_MS = 20_000;

interface NetworkEvent {
  what: "sent" | "answered" | "finished" | "failed";
  request: Request;
}

// Every request of the page, in the order the browser reported it. No route on /api/events: a
// held route keeps the POST in the browser, so it would never reach the Worker.
function networkEvents(page: Page): NetworkEvent[] {
  const events: NetworkEvent[] = [];
  page.on("request", (request) => events.push({ what: "sent", request }));
  page.on("response", (response) => events.push({ what: "answered", request: response.request() }));
  page.on("requestfinished", (request) => events.push({ what: "finished", request }));
  page.on("requestfailed", (request) => events.push({ what: "failed", request }));
  return events;
}

// The debounced flush of src/client/sync.ts, sent as JSON a second after the last event. The
// keepalive POST the page sends on pagehide (flushOnHide) goes to the same URL as text/plain
// during the navigation itself; it is not the one in flight and is not waited for.
function isFlushPost(request: Request): boolean {
  return (
    request.method() === "POST" &&
    new URL(request.url()).pathname === "/api/events" &&
    request.headers()["content-type"] === "application/json"
  );
}

/**
 * Whether the POST was still unanswered when the navigation began, and how it ended. `gotoAt` is
 * how many events had arrived when the test called `page.goto`.
 *
 * The browsers end such a POST differently. WebKit cancels it as the navigation begins, just
 * before it reports the navigation's request. Chromium lets it run until the new document
 * commits and then drops it without a finished or failed event; its answer may arrive in between.
 */
function overlap(
  events: NetworkEvent[],
  post: Request,
  gotoAt: number,
): { isProven: boolean; ending: string } {
  const sent = events.findIndex((event) => event.what === "sent" && event.request === post);
  const navigated = events.findIndex(
    (event, at) => at > sent && event.what === "sent" && event.request.isNavigationRequest(),
  );
  if (navigated === -1) return { isProven: false, ending: "no navigation request seen" };
  // The first sign that the POST was over: the server's answer, or the failure.
  const ended = events.findIndex((event) => event.what !== "sent" && event.request === post);
  const end = events[ended];
  if (!end) return { isProven: true, ending: "never answered" };
  const what = `${end.what} ${post.failure()?.errorText ?? ""}`.trim();
  if (ended > navigated)
    return { isProven: true, ending: `${what} after the navigation's request` };
  // Over before the navigation's request: an overlap only if the navigation cancelled it.
  return {
    isProven: end.what === "failed" && ended >= gotoAt,
    ending: `${what} before the navigation's request`,
  };
}

// A guest answers one card, and the page goes to `path` the moment the answer's POST leaves.
async function navigateDuringEventsPost(page: Page, path: string): Promise<void> {
  await freshDatabase();
  await page.goto("/");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Practice these" }).click();
  const card = await nextCard(page);

  const events = networkEvents(page);
  const flushed = page.waitForRequest(isFlushPost);
  await answerCard(page, card);
  await page.getByRole("button", { name: "Continue" }).click();
  const post = await flushed;
  const gotoAt = events.length;
  await page.goto(path);

  // Recorded before the caller's assertion, so a run that hangs still says whether it overlapped.
  // The new page has loaded by now, so whatever the old page's POST came to has been reported.
  // An unproven run is not a clean run, and not a failure: the report counts it apart.
  const { isProven, ending } = overlap(events, post, gotoAt);
  test
    .info()
    .annotations.push(
      { type: "overlap", description: isProven ? "proven" : "unproven" },
      { type: "overlap-post", description: ending },
    );
}

test("home loads after a navigation while an events POST is in flight", async ({ page }) => {
  await navigateDuringEventsPost(page, "/");
  await expect(page.getByRole("heading", { name: "Tere tagasi!" })).toBeVisible({
    timeout: LOADED_WITHIN_MS,
  });
});

test("the session loads after a navigation while an events POST is in flight", async ({ page }) => {
  await navigateDuringEventsPost(page, "/session");
  // A card, a sound drill trial or a lesson intro: anything but the skeleton.
  await expect(async () => {
    await currentStep(page);
  }).toPass({ timeout: LOADED_WITHIN_MS });
});
