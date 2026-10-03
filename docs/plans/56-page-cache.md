# 56 page-cache

Wave 13 · depends on 51 (Bjarne, 2026-10-03) · lane `server` · branch `pr/56-page-cache` · coder `sonnet`

## Goal

On 2026-10-03 at 20:31 the deployed Worker started failing with "Worker
exceeded CPU time limit" on the Free plan (10 ms). Cloudflare's Metrics
showed a median CPU time of 242.89 ms per request. Bjarne moved the account
to Workers Paid the same evening (A2), so nothing fails now, but the cost
per request is wrong for an app whose pages are static.

Root cause, found the same evening. `open-next.config.ts` is
`defineCloudflareConfig({})`, so OpenNext uses its `dummy` incremental
cache, which throws on every read. Next treats each prerendered page as a
cache miss and renders it again with React on every request, after loading
the Next server on a fresh isolate. Production `/progress` answers
`x-nextjs-prerender: 1` and `x-nextjs-cache: MISS`. The architecture says
app pages are static assets and only `/api/*`, auth and `/admin` run as
Worker code; this plan makes that true.

The fix is OpenNext's documented setup for a site that serves prerendered
pages and needs no revalidation
([caching docs](https://opennext.js.org/cloudflare/caching)): the
read-only static-assets incremental cache plus cache interception.
Interception answers a cached page in OpenNext's routing layer, before the
Next server loads. It is needed on our pinned versions, not optional:
Next 16.3.8 looks pages up under its new route-cache key, which
@opennextjs/aws 4.1.6 (inside @opennextjs/cloudflare 1.20.7) does not
write, so the cache alone still misses. The interceptor uses the key the
build writes. @opennextjs/cloudflare 1.20.8 fixes the key; upgrading is a
dependency change and not part of this plan.

Measured locally the same evening (OpenNext preview, 30 sequential
requests after warm-up, machine under load, wall time as the CPU proxy):

| Route | dummy cache, median | static assets + interception, median |
|---|---|---|
| `/progress` | 32–41 ms | 6–7 ms |
| `/` | 30–39 ms | 7–8 ms |
| `/impressum` | 32–41 ms | 6–8 ms |
| `/api/auth/get-session` | 14–24 ms | unchanged (dynamic) |

Security, checked before writing this plan: the cache holds only what the
build prerendered, and a prerendered page cannot contain anyone's data
(no cookies, no session at build time). Cache files live under
`cdn-cgi/_next_cache` in the Workers assets, which Cloudflare serves only
to the Worker in production. Intercepted responses keep every header from
`next.config.ts` `headers()` (CSP, XFO, COOP, nosniff). PPR, which
interception does not support, is not used.

Not part of this plan: the OpenNext 1.20.8 upgrade, the CPU of API routes
(Better Auth start-up, one database connection per request), ISR.

## Owns

- `open-next.config.ts`.
- `e2e/page-cache.test.ts` (new).
- `docs/architecture.md`: only the "Hosting" bullet's sentence on how
  pages are served.

## Read first

- `open-next.config.ts`, `wrangler.jsonc`, `next.config.ts` (`headers()`).
- `node_modules/@opennextjs/cloudflare/dist/api/config.js` and
  `dist/api/overrides/incremental-cache/static-assets-incremental-cache.js`.
- `playwright.config.ts` (the e2e run is the OpenNext preview) and
  `e2e/smoke.test.ts` for the style.
- `docs/architecture.md` "Hosting", `docs/decisions.md` A2.

## Steps

1. Serve prerendered pages from the build. `open-next.config.ts` sets
   `incrementalCache: staticAssetsIncrementalCache` (import from
   `@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache`)
   and `enableCacheInterception: true`. The comment says why both are
   needed on 1.20.7 and that the cache is read-only (no ISR) → verify:
   `pnpm exec opennextjs-cloudflare build`, then `preview` on a free
   port: `/`, `/progress`, `/impressum`, `/privacy`, `/settings`,
   `/session` answer 200 with `x-opennext-cache: HIT` and their own
   `<title>`; `Content-Security-Policy` and `X-Frame-Options` are on
   those responses; `/api/health` answers 200 with no `x-opennext-cache`
   header. Paste the curl output.

2. Pin it in e2e. `e2e/page-cache.test.ts`: the prerendered routes from
   step 1 answer with `x-opennext-cache: HIT` and the CSP header, and an
   `/api/*` route does not carry the header. A future config change that
   drops the cache fails here → verify: `bash scripts/e2e.sh e2e/page-cache.test.ts`
   passes; with the config change reverted locally it fails (show both).

3. Client navigation still works. Interception also answers RSC and
   segment-prefetch requests from the cache → verify: the full
   `bash scripts/e2e.sh` passes; `pnpm typecheck`, `pnpm lint`,
   `pnpm test` pass.

4. Architecture text. The "Hosting" bullet says prerendered pages are
   read from the build's cache in Workers static assets and answered
   before Next loads, which needs `opennextjs-cloudflare deploy` (it
   populates the cache; a plain `wrangler deploy` would not) → verify:
   the diff of `docs/architecture.md` touches only that bullet.

## Done when

- Every verify above holds and the head commit carries `local-gate`.
- After the release (`scripts/release.sh`, by the orchestrator once
  merged): production `/progress` and `/` answer `x-opennext-cache: HIT`,
  and the median CPU time of the new version in Cloudflare Metrics is
  written into this plan's Result section by Bjarne or the orchestrator.

## Result

(Filled in after the release.)
