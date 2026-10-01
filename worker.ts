// The Worker's entry (plan 25): OpenNext's worker plus the daily retention run
// on the Cron Trigger in wrangler.jsonc. `fetch` is OpenNext's own handler, so
// no request can start the job; `/__scheduled` exists only under
// `wrangler dev --test-scheduled`.
import { runWithCloudflareRequestContext } from "./.open-next/cloudflare/init.js";
import openNext from "./.open-next/worker.js";

interface ScheduledController {
  readonly scheduledTime: number;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

// OpenNext's context helper takes a request and a trigger has none. The first
// call in an isolate also notes the request's origin for Next, and every later
// fetch in that isolate gets it. So the request is to the deployment's own URL
// (BETTER_AUTH_URL: the preview's, a workers.dev host's), and to the site only
// when that is unset or no URL.
const SITE = "https://veidi.app/";

function ownUrl(env: unknown) {
  if (typeof env !== "object" || env === null || !("BETTER_AUTH_URL" in env)) return SITE;
  const url = env.BETTER_AUTH_URL;
  return typeof url === "string" && URL.canParse(url) ? url : SITE;
}

// eslint-disable-next-line import-x/no-default-export -- a Worker's handlers are its module's default export
export default {
  fetch: openNext.fetch.bind(openNext),

  // Runs the job the way OpenNext runs a request: the helper fills process.env
  // and sets the context `db` reads, so the run gets a connection of its own
  // that `ctx` keeps alive until it is closed (src/server/db/client.ts). The
  // server modules parse the env when they load, hence the imports in here.
  async scheduled(controller: ScheduledController, env: unknown, ctx: ExecutionContext) {
    await runWithCloudflareRequestContext(new Request(ownUrl(env)), env, ctx, async () => {
      const [{ db }, { runScheduledRetention }] = await Promise.all([
        import("@/server/db/client"),
        import("@/server/retention"),
      ]);
      await runScheduledRetention(db, controller.scheduledTime);
    });
  },
};
