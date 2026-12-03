# Architecture

**Status, 2026-12-03:** this is the design as built for the beta. Items
marked for "after the beta" or "before the public launch" were never done:
the app stays invite-only and is shut down at the end of January 2027
(P3).

How Veidi is built. Why each choice was made is in `docs/decisions.md`;
the engineering rules are in `docs/standards.md`.

- `content/unit-NN.json`: curriculum, same format as the old `lessons/`.
  A build script (port of `build.py`) validates it, fetches missing audio
  from `api.tartunlp.ai/text-to-speech/v2` into `public/audio/`, and emits
  typed content. Content is static, shipped with the app, never in the DB.
- Item IDs are stable. Events refer to item IDs, so fixing a phrase must
  not change its ID. The build script fails if an ID disappears without
  being marked as removed. Replay skips events for removed items.
- Scheduler, planner and grading run in the browser, as now. The server
  holds a learner's state only as events and settings (plus accounts,
  sessions, invites and reports).
- Progress is an append-only event log. The client replays it with a reducer
  `apply(state, event)` into card states, skill accuracy, streak days, speed
  and unlocked lessons. The old `record*` functions in `model.mjs` become
  that reducer. A heavy user makes ~3,000 events a semester; replay takes
  milliseconds. A cached snapshot only if that ever changes.
- Postgres via Drizzle, migrations with `drizzle-kit`. Tables: Better Auth's
  own (`user`, `session`, `account`, `verification`) plus:
  - `event (id uuid pk, user_id, at timestamptz, kind, ref, data jsonb)`,
    index on `(user_id, at)`, cascade on user delete. `id` is a UUIDv7 made
    on the client. `kind` is `answer | sound | dialogue | lesson | time`;
    `ref` is the item, sound tag, dialogue or lesson ID. Answers store the
    rating given, so replay is deterministic.
  - `user_settings (user_id pk, retention, minutes, updated_at)`.
- Payload shapes: one Zod discriminated union per `kind`, shared by client
  and server. The server validates every event; Drizzle types `data` from it.
- API: `POST /api/events` inserts a batch with `ON CONFLICT (id) DO
  NOTHING`, so retries and the `keepalive` flush on page hide never count
  twice. `GET /api/events` returns all of the user's events on load.
- Bad connections: new events go into an IndexedDB queue first and are
  sent from there, also after a reload. A dropped connection never loses
  an answer. Full offline (Serwist service worker caching app and audio)
  after the public launch, only if people ask for it.
- Two devices: both only append, the server holds the union, each client
  replays. Nothing overwrites anything.
- Guest to account: Better Auth anonymous plugin's link hook moves the
  guest's events to the account. If the account already has events, the
  histories are merged the same way. A guest can learn for their first day
  only: after the first session, or when a guest ends it early, a
  skippable "save your progress" prompt; from the next day (4 am rollover)
  the same screen is a gate on home, session and progress. Settings (with
  export and delete) and the legal pages stay open. "Log in" links open
  the same screen as a log-in (title "Log in", no "Not now"); an unknown
  email while invite-only gets its own message instead of a generic error
  (A4).
- FSRS: `ts-fsrs` (official TypeScript implementation, FSRS-6) behind a thin
  `src/domain/srs.ts`, so the planner never sees library types. Settings as today:
  retention 0.9, learning steps 1 and 10 min, relearning 10 min, the old
  weights `W` as defaults. Fuzz must be deterministic for replay; the old
  calendar-day rule for elapsed days must be checked against ts-fsrs's.
  Per-user parameter optimization after the beta, from the event log.
- No import of the old personal progress. Bjarne starts over.
- Reports: `report (id, user_id, item_id nullable, category, note, context
  jsonb, created_at, resolved_at)`. Categories: Estonian is wrong,
  translation is wrong, audio sounds wrong, app bug, other. Context is
  filled in automatically: item ID, exercise type, what the user typed,
  page, app version (git commit). A report button on every phrase plus a
  general "Feedback" entry in the footer. Each report also sends Bjarne a
  short notification email ("New report, see /admin") without the report's
  content (P9). Content reports feed the validation stage of that unit;
  the fix is a content diff, then `resolved_at` is set.
- Guest linking gotcha: Better Auth deletes the anonymous user when it links
  an account. `onLinkAccount({ anonymousUser, newUser })` moves the guest's
  events first, and a test proves nothing is lost to the cascade.
- Access control: one `databaseHooks.user.create.before` hook covers every
  way a user gets created (anonymous guest and email sign-up). It reads
  `app_settings.signup_mode` (`invite | public`). In invite mode a new user
  needs a valid invite cookie, set by `/invite/[code]`. Existing users can
  always log in. Tables: `app_settings (key pk, value)`,
  `invite (code pk, label, max_uses default 1, uses, revoked_at,
  created_at)`, and `user.invite_code` to see who came through which link.
- Admin: Better Auth `admin` plugin, Bjarne via `adminUserIds`. `/admin`
  only for role `admin`. Aggregations in SQL in server components; one
  shadcn chart (Recharts v3) in a client component.
- Retention: guests deleted after 30 days without activity. Saved accounts
  deleted after 12 months without activity, with a warning email 2 weeks
  before. Reports go with the account. "Delete my account" is immediate.
  A daily Cloudflare cron trigger does this; it lands before the beta (L4).
- Sessions don't store IP address or user agent: a session create hook
  blanks both (L8). Rate limiting reads the IP from the request.
- Login: Better Auth `emailOTP` plugin. 6-digit code, valid 10 minutes,
  limited attempts per code. Rate limit sends per email and per IP so the
  form can't be used to spam strangers or burn the Brevo quota.
- Hosting: Cloudflare Workers with `@opennextjs/cloudflare`. Workers Builds
  deploys the GitHub branch `production`; `scripts/release.sh` moves it to a
  green `main` commit (A16). Audio is a static asset (free, unlimited, not
  counted as requests). Prerendered pages are read from the build's cache in
  Workers static assets and answered before Next loads, so a page view runs
  almost no Worker code. That needs `opennextjs-cloudflare deploy`, which
  uploads the cache; a plain `wrangler deploy` would not. Only `/api/*`, auth
  and `/admin` run the Next server. Data at rest only in Neon
  `eu-central-1`.
- Workers Paid since 2026-10-03 (A2): 30 s CPU per request by default and
  10 million requests a month included. The Free plan's 10 ms CPU was not
  enough while prerendered pages were rendered on every request (plan 56).
  Server code still stays small: session check, Zod validation, one DB
  write, so the CPU billed per request stays low.
- DB driver: `pg` everywhere, one connection per request on Workers. The
  deployed Worker connects through Cloudflare Hyperdrive (pooling in front of
  Neon, query caching off, A16); local dev, CI and the preview connect to
  `DATABASE_URL`.
- Email: Brevo HTTP API via `fetch` (no SMTP from Workers), sender
  hello@veidi.app, anonymous tracking, log retention 1 month. The inbox for
  hello@ is mailbox.org; MX to mailbox.org, one SPF record naming mailbox.org,
  DKIM for each (A6).
- Test locally with the OpenNext Workers preview, not only `next dev`;
  behaviour can differ. New Next.js security releases may reach OpenNext a
  few days later; check its release notes when bumping.
- Portability: Route Handlers only, no host-specific features
  in app code, so a move to Railway needs no code changes.
- No Server Actions. All mutations are Route Handlers under `app/api/*`
  with a Zod schema each; Server Components only read. Reasons: every
  Server Action is a public POST endpoint that is easy to forget to
  protect; the event sync needs plain
  HTTP anyway (`fetch` with `keepalive`, retries from the IndexedDB queue);
  and an explicit API stays usable for a native app later. Enforced with an
  ESLint rule that rejects `"use server"`.
- Security: auth is checked in every route handler and on the admin page,
  never only in `proxy.ts` (Next 16's middleware). Keep Next.js and Better
  Auth on their latest patch versions; both had critical fixes in 2025–26,
  among them the React Server Components bug CVE-2025-55182, which only
  patching fixes.
- Backups: Neon's restore history (6 hours on Free) plus a manual Neon
  snapshot before risky changes (a migration, a release touching guest
  linking or deletion). No GitHub backup job: GitHub's DPA doesn't cover
  free accounts. Before the public launch, decide on Neon Launch with
  daily snapshots kept 30 days (A2).
