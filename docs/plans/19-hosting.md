# 19 hosting

With Bjarne, Wed 30 Sep or Thu 1 Oct, after he has created the accounts ·
depends on 03, 06 · lane `harness` · branch `pr/19-hosting`

## Goal

The app runs on veidi.app: Cloudflare Workers via OpenNext, Neon Postgres
in Frankfurt, Brevo for the login codes. This is the hosting gate from
`docs/architecture.md`, moved after the overnight run because the accounts don't exist
yet.

## Bjarne first (not agent work)

- [x] **Register veidi.app first** (P2, still free on 2026-09-30): Cloudflare
      account (card needed), Domain Registration → register veidi.app with
      accurate contact details (his own, redacted in public WHOIS by
      default), auto-renew on. It then appears as a zone in the account
      with Cloudflare DNS; everything below adds records there. `.app`
      is HTTPS-only (HSTS preload), which Cloudflare serves anyway. Check
      the price and steps in Cloudflare's current Registrar docs.
      Done 2026-10-01, expires 2027-10-01.
- [ ] Brevo first (A6): sign up as early as possible, new accounts can need a
      manual activation. Then veidi.app as sender domain, DKIM records in
      Cloudflare DNS, domain verified, API key. Login doesn't work before the
      domain is verified. Settings: transactional log retention 1 month,
      anonymous email tracking on; ask support to switch transactional
      tracking off.
      Done 2026-10-01: domain authenticated (brevo-code TXT, two DKIM
      CNAMEs), no branded subdomain, API keys `veidi-production` and
      `veidi-local` in 1Password. 2026-10-02: log retention 1 month and
      per-contact pixel tracking consent on (Bjarne). Anonymous tracking
      could not be switched on; with the consent feature on and the code's
      `contactPixelTrackingConsent: false`, Brevo's help says it tracks
      neither opens nor clicks. The support request was not sent (Bjarne).
      Open: the raw headers of one mail, to see that no pixel is in it.
- [x] Cloudflare: Workers enabled on the account that holds veidi.app, the
      GitHub repo connected (Workers Builds).
      Done 2026-10-01: Worker `veidi`, branch `production`, builds for
      other branches off, account password and two-factor login set.
- [x] Neon: project in `eu-central-1`, a `main` branch, connection string
      into the Worker's secrets.
      Done 2026-10-01: project `veidi`, Postgres 18, database `veidi`; the
      Console calls the default branch `production`. Open: the direct
      connection string goes into the Hyperdrive config and the build
      variables, not a Worker secret (see below). Done 2026-10-02.
- [ ] mailbox.org Standard with veidi.app as custom domain, address
      hello@veidi.app; MX records to mailbox.org in Cloudflare DNS; one SPF
      record naming mailbox.org (Brevo needs no SPF entry on its shared
      IPs, only its DKIM records); DMARC. Same address for
      `CONTACT_EMAIL` and `MAIL_FROM` (L10). Set it up in Outlook or Apple
      Mail. Ask mailbox.org for their processing agreement (AV-Vertrag).
      Done 2026-10-01: aliases hello@ and postmaster@, 4 MX, 4 DKIM CNAMEs,
      SPF, one DMARC record (`p=none`, reports to postmaster@), mail tested
      both ways. Open: the mail client and the AV-Vertrag.
- [x] Worker env (Bjarne enters them): `OPERATOR_NAME`,
      `OPERATOR_ADDRESS`, `CONTACT_EMAIL`, `OPERATOR_EMAIL`. Values from the
      legal review, never committed.
- [x] Cloudflare: Bot Fight Mode stays off (it sets a cookie, L6).
      Checked 2026-10-02: `/` sets no cookie.
- [ ] Neon: note how to take a manual snapshot before a risky change (A2).
- [ ] DPAs accepted (Cloudflare, Neon, Brevo, mailbox.org), see `docs/legal.md`.
- [x] Secrets entered by Bjarne himself: Worker secrets in the Cloudflare
      dashboard. Agents never see the values.

## Steps

1. `wrangler.jsonc` and OpenNext config, custom domain veidi.app, static
   assets for pages and `public/audio`, `"observability": {"enabled": true}`
   set explicitly (Workers Logs, 3 days, L9) → verify: `pnpm preview` runs the
   Workers build locally against Docker Postgres.
2. Neon driver: HTTP for single queries, WebSocket pool for transactions
   (guest merge), chosen by env → verify: integration tests pass against a
   Neon branch once.
3. Migrations on deploy (`drizzle-kit migrate` in Workers Builds) → verify:
   a fresh Neon branch gets every table.
4. Workers Builds from the GitHub branch `production` (A16), build
   `pnpm db:migrate && NEXT_PUBLIC_COMMIT=$WORKERS_CI_COMMIT_SHA pnpm exec opennextjs-cloudflare build --env=production`
   (without the variable the version line in settings and reports says "dev"),
   deploy `pnpm exec opennextjs-cloudflare deploy --env=production` → verify:
   moving `production` forward to `main` deploys; a merge into `main` does not.
5. Hosting gate on veidi.app → verify: a guest session, an email code
   arriving via Brevo, an event row in Neon, CPU per request well under
   10 ms in the Workers dashboard. Fails on CPU → Workers Paid; OpenNext
   trouble → Railway (no code changes, see `docs/architecture.md` Portability).
6. (Dropped 2026-09-30: no GitHub backup job, see A2. Backups are Neon's
   restore history and manual snapshots.)

## Decided since this plan was written (2026-09-30 to 2026-10-01)

- The pg connection is per request since plan 20; step 2 picks the
  production driver, Neon serverless or Hyperdrive (blocked.md "14 workers
  db connection"). Picked 2026-10-01 (Bjarne): Hyperdrive with `pg`, the
  driver local dev, CI and the tests run. Query caching off (a cached
  session read would outlive a logout), Neon's direct connection string,
  not the `-pooler` one. `src/server/db/client.ts` changes last, after plan
  30 (which may edit it) has merged.
- Releases (A16, 2026-10-01): the branch `production` exists on GitHub
  (created at 8a517cb). A release is `scripts/release.sh`: it refuses a
  commit that is not on `main`, is behind `production`, or lacks a green
  `ci` and `e2e`, lists what ships and names new migrations, then
  fast-forwards.
- Neon runs Postgres 18 (no in-place major upgrade there); `docker-compose.yml`
  and CI move from 17 to 18 in plan 37, not here, because that recreates
  the local volume every worktree shares.
- Builds for other branches stay off in Workers Builds: the build command
  migrates Neon, so a build of a `pr/` branch would apply unmerged
  migrations to production. Step 4's verify includes "a push to a `pr/`
  branch starts no build".
- Agents cannot release: `.claude/hooks/bash-guard.mjs` refuses a push that
  names `production` and any run of `scripts/release.sh`.
- Brevo must not block unknown IPs for the API keys (Workers have no fixed
  address). It is off; Brevo's help says it can switch on by itself after
  30 days without a new IP, so check Security → Authorized IPs first when
  login mail stops.
- Build-time env for Workers Builds, not only runtime secrets:
  `next.config.ts` imports `src/server/env.ts`, so the build needs
  `DATABASE_URL`, `BETTER_AUTH_SECRET`, and with `DEPLOY_ENV=production`
  every production value. `/impressum` is prerendered, so `OPERATOR_*` and
  `CONTACT_EMAIL` must be build variables too. `NEXT_PUBLIC_COMMIT` comes
  from the Workers Builds commit variable.
- `ADMIN_USER_IDS` is required in production but Bjarne has no user id
  before he signs up: first deploy with a placeholder id, sign up on
  veidi.app, put his id in, redeploy.
- `DEPLOY_ENV=production` in the Worker vars; the deploy check curls
  `/dev/kit` and `/dev/screens` and expects 404 (blocked.md "04 ui-kit
  06:40").
- The retention cron trigger (plan 25) runs once on the deployed Worker.
- Pre-launch checklist, not the beta: switching `signup_mode` to public
  must also switch `robots.ts` and the robots meta, or the site stays
  noindex (blocked.md "15 legal-pwa 05:10").

## Security audit notes (docs/audits/2026-10-01-security.md, "Notes for plan 19")

Decided in blocked.md "28 security-audit deploy-preconditions": this plan
works through them, the first three before go-live.

1. `DEPLOY_ENV=production` at build and at runtime: runtime is in
   `wrangler.jsonc`; the build variable is entered in Workers Builds. Done:
   the deployed `/` sends HSTS, which the build adds only with it.
2. Build only in Workers Builds, never deploy from the laptop. Rule.
3. After the deploy: `/dev/kit` and `/dev/screens` 404; HSTS and the CSP on
   `/`; `/cdn-cgi/handler/scheduled` not 200; sign-out with
   `Origin: http://veidi.app` is 403. Part of the hosting gate. Done
   2026-10-02, see below.
4. `workers_dev: false`, `preview_urls: false`, `observability` explicit.
   Done in `wrangler.jsonc`.
5. `public/_headers`: nosniff on every static asset, immutable caching for
   `/_next/static/*`. Done, checked in the preview.
6. Driver: Hyperdrive (A16) in place of Neon's pooler. Repeat the audit's
   burst (3.5 E6) once after the deploy; a rate limiting rule on `/api/` is
   Bjarne's call. Open.
7. Zone: Always Use HTTPS, minimum TLS 1.2, Bot Fight Mode off. Bjarne. Done
   2026-10-02, checked from outside, see below.
8. Secrets as secrets; never set `BETTER_AUTH_SECRETS`,
   `BETTER_AUTH_TRUSTED_ORIGINS` or `BETTER_AUTH_TELEMETRY`. At the env step.
9. Brevo: per-contact tracking consent feature on (or the code's
   `contactPixelTrackingConsent: false` is ignored), log retention 1 month,
   support asked about transactional tracking. Bjarne. Consent feature and
   retention done 2026-10-02; support not asked.
10. Paperwork: `docs/legal.md` (signing deferred, see there).

## First deploy and hosting gate (2026-10-02)

veidi.app is live since 13:46 UTC on main `7d2162d`, released with
`scripts/release.sh` (hosted `ci` and `e2e` green on that commit).

What the first deploy needed beyond this plan:

- The deploy command in Workers Builds is
  `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgres://build:build@127.0.0.1:5432/build pnpm exec opennextjs-cloudflare deploy --env=production`.
  OpenNext's deploy starts wrangler's platform proxy for the environment,
  and the proxy refuses a Hyperdrive binding without a local connection
  string. The address is a dummy and is never connected to. Follow-up: a
  `localConnectionString` on the binding in `wrangler.jsonc`, then the
  prefix can go.
- Build variables (ten): `DATABASE_URL`, `BETTER_AUTH_SECRET`,
  `BREVO_API_KEY`, `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `OPERATOR_EMAIL`,
  `ADMIN_USER_IDS`, `DEPLOY_ENV`, `BETTER_AUTH_URL`, `CONTACT_EMAIL`.
  Runtime (six, all type Secret, or a deploy removes them): the same
  without `DATABASE_URL` (plan 35) and without the three that
  `wrangler.jsonc` sets.
- The build image takes Node 24 from `.nvmrc` and pnpm 11.10.0 from
  `packageManager`; no version variable is needed.
- The first user: the database is empty and sign-up is invite-only, so the
  first invite was one `INSERT INTO invite` in Neon's SQL editor. Bjarne
  signed up with it; his id went into the `ADMIN_USER_IDS` secret in the
  dashboard (a secret edit deploys, no second release) and into the build
  variable.
- `release.sh` printed "No new migrations." although the build applied all
  four to the empty database: it compares `drizzle/` between two commits.
- `drizzle-kit migrate` warns that pg 9 will read `sslmode=require` with
  libpq's weaker meaning. Before that upgrade the build's `DATABASE_URL`
  should say `sslmode=verify-full`.

The gate, checked from outside with curl and openssl:

| Check | Result |
| --- | --- |
| `/dev/kit`, `/dev/screens` | 404 |
| HSTS and CSP on `/` | both sent, with nosniff, `x-frame-options: DENY`, referrer and permissions policy |
| `/cdn-cgi/handler/scheduled` | 404 |
| Sign-out with `Origin: http://veidi.app` | 403 `INVALID_ORIGIN` with a session cookie (200 without any cookie: nothing to protect) |
| `http://veidi.app/` | 301 to https |
| TLS 1.0, 1.1 | refused; 1.2 and 1.3 accepted |
| Static assets | nosniff on all, immutable caching on `/_next/static/*`, `/_headers` 404 |
| Cloudflare injections on `/impressum` | none (no analytics beacon, no email obfuscation), no cookie on `/` |
| `veidi.bjarne-0004.workers.dev` | 404 |
| Guest sign-in without an invite | 403 `signup_closed` |
| Worker size | 21.7 MiB of 64 MiB (dry run before the release, on `25b0794`) |

Seen by Bjarne, reported as fine, no figures recorded here: the login mail
from hello@veidi.app (it arrived, he signed up with its code), CPU per
request in the Workers dashboard, an event row in Neon, `/admin` with his
id. Hyperdrive in front of Neon works: sign-up and sign-in ran through it.

Still open: the retention cron's first run (04:00 UTC, look at the
Worker's logs on 2026-10-03); the audit's burst (note 6) and the rate
limiting rule; the mail's raw headers (DKIM, DMARC, footer, pixel) written
down; DMARC beyond `p=none`; the mail client for hello@; the Neon snapshot
note. If the mail carries no pixel, the privacy page's sentence about one
says more than happens; rewording it is Bjarne's call.

## Done when

The hosting gate passed, or its failure has a decision (Paid or Railway)
written into `docs/decisions.md` (A2) and `docs/architecture.md`.
