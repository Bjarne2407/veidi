# 32 mail-cap

Wave 7 · depends on 28 · lane `server` + `client` · branch `pr/32-mail-cap` · coder `opus` (auth: the limiter shares the `rate_limit` table with Better Auth's limiter, now on a custom store, and a wrong key, window or order can lock real users out or let a sender through)

## Goal

Before the friends beta and good enough for the public launch: nobody can
use Veidi to flood a stranger's inbox or use up the day's mail quota (Brevo
sends 300 a day; after that nobody can log in until it resets), without
blocking people who share an IP (universities, cafés, carrier NAT, IPv6).
Plus three small findings of the security audit. Decided by Bjarne on
2026-10-01 in blocked.md "32 mail-cap design · 2026-10-01 17:45" (all five
layers below; it supersedes the numbers in "28 security-audit limits") and
items 4, 5 and 6 of "28 security-audit small-fixes-outside-the-plan":

- **L0, only mail what can succeed.** While sign-up is invite-only, a code
  is mailed only to an address that has an account, for a request with a
  usable invite cookie, or for an admitted guest session. Otherwise the
  answer is exactly the "sent" answer and nothing is mailed or stored.
  The mail runs in the background (`ctx.waitUntil`), so both paths answer
  the same way and in the same time.
- **L1, edge rule (no code).** One free Cloudflare WAF rate-limiting rule:
  more than 20 POSTs to `/api/auth/*` per IP in 10 s gets a 10 s block.
  Bjarne sets it in the dashboard; this plan only writes the note for plan
  19 (step 7).
- **L2, per address.** 60 s between sends, at most 5 an hour and 10 a day.
- **L3, global budget.** Veidi's own count of 270 code mails a day (30 of
  Brevo's 300 stay for admin and retention mails). Addresses without an
  account may use at most 150 of it; the rest is reserved for addresses
  that have one. An admin alert mail once a day at 80 %, log lines at 50,
  80 and 100 %. Veidi's day resets a little before Brevo's.
- **L4, per network, soft.** Count per IPv4 address and per IPv6 /56. Up to
  10 sends an hour from one network go through; above that, or once the
  global budget is over 50 % used, the request needs a proof of work
  (SHA-256 in a Web Worker through Web Crypto, a signed stateless server
  challenge with a 5-minute expiry, about 1 to 2 s on a phone). Hard stop
  at 100 a day per network.
- Counter keys are HMAC-SHA256 of the address or network, never the plain
  value, in the existing `rate_limit` table; daily rows live up to about
  48 hours. L8 and L11 change to "Abuse counters hold a pseudonymised form
  of the email address and network, deleted within two days."
- Better Auth's own rate limiter (the burst guard, the guest sign-in rule
  and its defaults) stores its `<ip>|<path>` key the same way, through
  `rateLimit.customStorage`, so no `rate_limit` row holds a plain IP and
  the L8 sentence is true for every row (blocked.md "32 mail-cap
  new-address cap and L8 wording" (2)). If the installed Better Auth
  can't take a custom store for this, the lead stops and says so in the
  PR body, and L8 gets the fallback clause "and the network address in
  plain form for up to a day" instead.
- For the beta a code request for a new address over its share of the
  budget gets a 429 (blocked.md, same entry, (1) A). Before the
  public switch this changes to a uniform "sent" with no mail and a busy
  hint on the code screen after a resend (B); that is not built here, and
  Bjarne gives its copy then.
- The invite route redirects without the Host header, parses its
  parameter with a schema, and its cookie gets the `__Host-` prefix (R20,
  R23, R24).
- The content validator allows only the six HTML tags grammar and sound
  notes use (R31).
- The route-handler lint rule requires `requireFreshAdmin` in admin route
  handlers (R32).

No new dependency, no third-party request, no consent, no schema change,
no contract change. Not in scope: a write cap on `POST /api/events`, a
lockout across codes, and the guest sign-in limit (10 an hour per IP,
`GUEST_SIGN_IN_*`), which also hits shared IPs at the public launch: a note
for Bjarne in the PR body, not a change here.

## Owns

- `src/server/auth/rate-limit.ts` and `src/server/auth/rate-limit.int.test.ts`: the
  counter primitive, the HMAC keys, L2 and L4's counters, and the
  `customStorage` that Better Auth's limiter uses.
- `src/server/auth/proof-of-work.ts` (new) and `src/server/auth/proof-of-work.test.ts`
  (new): issue and verify challenges (pure, Web Crypto), plus
  `src/server/auth/proof-of-work.int.test.ts` (new) for the used-challenge row.
- `src/server/auth/send-budget.ts` (new) and `src/server/auth/send-budget.int.test.ts`
  (new): L3 and the alert.
- `src/server/auth/send-gate.ts` (new) and `src/server/auth/send-gate.int.test.ts` (new):
  L0's decision.
- `src/server/background.ts` (new) and `src/server/background.test.ts` (new): the
  background-task handler (`waitUntil` on Workers, tracked promises
  elsewhere, `flushBackground()` for tests).
- `src/server/auth/index.ts`: the `rateLimit` block (the
  `SEND_OTP_PATH` custom rule becomes a burst guard and the block gets
  `customStorage`, step 1), the send-code branch of the
  `before` hook, the `sendVerificationOTP` callback, and
  `advanced.backgroundTasks`. Nothing else in the file.
- `src/server/auth/email-leftovers.ts` (deletes the hashed address keys
  too).
- `src/server/retention.ts`: `pruneExpired` only (this plan's rows go
  once their window has ended, step 6).
- Existing tests whose send-limit or `rate_limit` expectations change,
  those expectations only: `src/server/auth/email-otp.int.test.ts`,
  `src/server/auth/index.int.test.ts`, `src/app/api/account/route.int.test.ts`
  (the leftovers case, `rowsNaming()`), `src/server/retention-leftovers.int.test.ts`,
  `src/server/retention-prune.int.test.ts` (new cases only),
  `src/server/auth/closed-paths.int.test.ts` and
  `src/app/api/admin/users/[id]/route.int.test.ts` (their `email-otp:`
  prefix filters on `rate_limit` only), and three
  e2e files: `e2e/delete-account.test.ts` (the second send at :139, its
  `rate_limit` assertions at :140 and :158, and `OTP_COUNTER`),
  `e2e/second-device.test.ts` (the lines before the second send at :55)
  and `e2e/invite-gate.test.ts` (the unknown-email case at :110-121). If
  another test file breaks, its send-limit expectations are owned the
  same way; anything else in it is not.
- Client: `src/client/proof-of-work.ts` (new, the solver and the Worker
  start with a main-thread fallback), `src/client/proof-of-work.worker.ts`
  (new), `src/client/proof-of-work.test.ts` (new);
  `src/components/save-progress/auth-actions.ts` (`sendCode` and
  `errorKind` only) and `src/components/save-progress/auth-actions.test.ts` (their cases only).
- `next.config.ts`: a `worker-src 'self'` directive only, and only if the
  CSP blocks the solver's Worker (step 3), with a case in
  `src/server/security-headers.test.ts`.
- `docs/decisions.md`: the counter sentence of L8 and the "(about an
  hour)" parenthetical of L11 only. Plan 33 takes its counter sentence
  from these rows and does not edit them.
- `src/app/api/export/route.ts`: the comment on line 2 only.
- `src/app/invite/[code]/route.ts` and `src/app/invite/[code]/route.int.test.ts`;
  `src/server/access.ts` (`INVITE_COOKIE` only); `src/server/auth/invite-gate.ts`
  and `src/server/auth/invite-gate.int.test.ts` (the cookie name only).
- `scripts/content/validate.ts` and `scripts/content/validate.test.ts`.
- `eslint/veidi-plugin.mjs` (`route-handler-guard` only) and
  `eslint/veidi-plugin.test.ts`.
## Off limits

- Other open plans: 30 (`src/server/db/client.ts`,
  `src/client/auth-client.ts`, `src/client/sync.ts`,
  `src/client/use-progress.ts`, `src/app/_learner/learner.tsx`,
  `src/app/session/session-entry.tsx`), 31 (`package.json`, the lockfile,
  `.gitignore`, `src/instrumentation-client.ts`, `e2e/csp-console.test.ts`),
  33 (`src/app/privacy/**`), 34 (`src/client/local-data.ts`,
  `src/client/queue.ts`, `src/app/settings/settings-entry.tsx`,
  `src/components/save-progress/log-out-dialog.tsx`, `LOG_OUT_COPY` in
  `copy.ts`, `use-delete-account.ts`, `e2e/client-cleanup.test.ts`), 35
  (`src/server/env.ts`), C9 (`content/**`, `public/audio/**`,
  `src/generated/content.ts`, `scripts/content/check.ts`). Also off
  limits: `src/contracts/**`, `eslint.config.mjs`,
  `src/server/db/schema.ts`, `wrangler.jsonc`, `.env*`. Needing any of
  these is an `/escalate`.

`eslint/veidi-plugin.mjs` is lint config: when this PR merges, the
orchestrator asks every running lead to rebase.

## Read first

- blocked.md "32 mail-cap design · 2026-10-01 17:45" (the spec), and
  "28 security-audit small-fixes-outside-the-plan" items 4 to 6.
- `docs/decisions.md` A4 (log-in screens; in invite mode the app may show
  that an address has an account), L6, L8, L11.
- `docs/audits/2026-10-01-security.md` R9, R10, R20, R23, R24, R31, R32.
- `src/server/auth/rate-limit.ts`, `index.ts` (`rateLimit`, the `before`
  hook, `emailOTP`), `invite-gate.ts`, `email-leftovers.ts`;
  `pruneExpired` in `src/server/retention.ts`.
- Better Auth: the send route in
  `node_modules/better-auth/dist/plugins/email-otp/routes.mjs` (it stores
  the code, then calls `sendVerificationOTP(data, ctx)` through
  `runInBackgroundOrAwait`); `runInBackgroundOrAwait` and
  `advanced.backgroundTasks.handler` in
  `node_modules/better-auth/dist/context/create-context.mjs`;
  `runBeforeHooks` in `node_modules/better-auth/dist/api/dispatch.mjs` (a
  before hook's non-`context` return ends the request);
  `node_modules/better-auth/dist/api/rate-limiter/index.mjs`:
  `getRateLimitStorage` (a set `customStorage` replaces the database
  store and its `deleteExpiredRows`), `createRateLimitKey` and
  `NO_TRUSTED_IP_KEY` (the key the custom store receives).
- `getCloudflareContext` in `node_modules/@opennextjs/cloudflare` (the
  request's `ctx.waitUntil`).
- OWASP Forgot Password and Authentication cheat sheets (same answer and
  same timing whether or not an account exists).

## How the counters are stored

One primitive in `rate-limit.ts`: `consume(key, max, windowMs, now)`, a
single atomic upsert like today's `consumeEmailSend`, with one change: for
every key this plan writes, `lastRequest` holds the **end** of the current
window (window start + window length), not its start. A row is in its
window while `lastRequest > now`; when `now >= lastRequest` the next
consume starts a new window (count 1, `lastRequest = now + window`). So:

- Better Auth's limiter runs on this store too: `rateLimit.customStorage`
  is `{ consume(key, rule) }` (better-auth `dist/api/rate-limiter/index.mjs`,
  `getRateLimitStorage`; it returns `{ allowed, retryAfter }`), backed by
  the same primitive with the key `ba:` plus `HMAC-SHA256(k_rl, key)`,
  where `key` is Better Auth's `<ip>|<path>` (or `no-trusted-ip|<path>`).
  With a custom store set, Better Auth's database wrapper and its
  `deleteExpiredRows` no longer run, so `pruneExpired` is the only prune.
  It deletes this plan's rows (prefixes `addr-`, `net-`, `budget:`,
  `pow-used:`, `ba:`) once `lastRequest <= now`, and every other row
  (plain rows written before the deploy) at today's cutoff (step 6). No
  window is ever cut short. A `ba:` row lives at most its rule's window
  (60 s for the burst guard, the guest sign-in window, Better Auth's
  defaults) plus the time to the next daily run.
- Lifetimes: a daily row's window is at most 24 hours, a budget row's at
  most 25 hours (the rest of its budget day; the budget day is 23 or 25
  hours on the two clock-change dates of the reset zone), and the daily
  retention run (04:00 UTC) deletes a row at the first run after its
  window ends, so at most 24 hours later. Whether a row of this plan is
  gone within 48 hours of its first write depends on where the budget-day
  boundary falls against 04:00 UTC: step 4 computes the worst case for
  the reset time it finds (window end to the next 04:00 UTC run, plus
  the longest window) and puts the number in the PR body; if it is above
  48 hours, the lead moves the budget-day boundary by at most the
  difference toward the run or `/escalate`s, never changes the L8
  sentence on its own. With a midnight Europe/Paris reset the worst case
  is about 31.5 hours.
- Windows are fixed from the first send, not rolling: the limits hold per
  window, so a burst across a window edge can reach up to twice an hourly
  or daily number inside a rolling hour or day. This includes Better
  Auth's `ba:` rules: on main its database store sets `lastRequest = now`
  on every allowed request, so its window runs from the last allowed
  request; on this store it runs from the first (for example 10 guest
  sign-ins over 59 minutes, then an 11th at minute 61: main refuses it,
  this store allows it). Better Auth's `rule.window` is in seconds; the
  primitive takes milliseconds.
- Refusal answer: every refusal this plan adds (L2, `net-day`, L3) is the
  answer Better Auth's limiter gives (`rate-limiter/index.mjs:64`): 429,
  body `{ message }`, and an `X-Retry-After` header. For `net-day` and L3
  it is the seconds until the refusing row's window ends; for an `addr-*`
  refusal it is the rule's full window length (60, 3600 or 86400), never
  the remaining seconds, because anyone can ask for any address and the
  remaining time would tell them when its owner last asked for a code. Today's per-address refusal (the hook's
  `APIError("TOO_MANY_REQUESTS")`, `src/server/auth/index.ts:84`, no
  `X-Retry-After`) is replaced by it.
- Keys: `addr-min:`, `addr-hour:`, `addr-day:` plus
  `HMAC-SHA256(k_rl, counter form of the address)`; the counter form is
  the lowercased address with a `+tag` dropped from the local part
  (`a+x@example.com` counts as `a@example.com`), so plus variants that
  land in one inbox share one L2 count; it is used only for the counter
  key, never for the account, the mail target or the challenge binding
  (provider-specific forms such as Gmail's dots are not folded; named
  under "For Bjarne" in the PR body); `net-hour:`, `net-day:` plus
  `HMAC-SHA256(k_rl, network)` where the network is the IPv4 address or the
  IPv6 /56 prefix of `cf-connecting-ip` in one canonical text form (an
  IPv6 address is parsed to its 128 bits first, so every spelling of one
  address gives one /56; an IPv4-mapped `::ffff:a.b.c.d` counts as that
  IPv4) (the one header Cloudflare sets,
  as `advanced.ipAddress` already reads; never `x-forwarded-for`); a
  request without that header counts against `net-hour:unknown` and
  `net-day:unknown`. Global: `budget:<day>:all`, `budget:<day>:new`,
  `budget:<day>:alert`, `budget:<day>:log50|80|100` (no personal data);
  every `budget:` row, the marker rows included, carries the budget
  day's end as `lastRequest`, so a retention run inside the budget day
  never deletes it.
  Better Auth's limiter: `ba:` plus `HMAC-SHA256(k_rl, <ip>|<path>)`.
  Used challenges: `pow-used:<challenge id>` with `lastRequest` = the
  challenge's expiry.
- `k_rl` and `k_pow` are derived with HKDF-SHA256 (Web Crypto) from
  `BETTER_AUTH_SECRET` with the info strings `veidi:rate-limit:v1` and
  `veidi:proof-of-work:v1`. No new secret or env var: local, CI and
  production already set `BETTER_AUTH_SECRET`. Rotating it resets the
  counters, which is acceptable (stated in the code comment).
- The data is pseudonymised, not anonymous: Veidi holds the key, so the
  rows are still personal data (CJEU C-413/23 P), which is why L8, L11
  and the privacy page say so (step 6).

## Steps

1. Counter primitive and L2 (per address), replacing `consumeEmailSend`
   and the plain `email-otp:<email>` key. Limits: a second send within 60 s
   is refused; the 6th in an hour; the 11th in a day. Refusal is the
   limiter's 429 (storage section, "Refusal answer"). A refused request counts
   against nothing it didn't reach. Order inside L2: minute, hour, day,
   each checked and counted only after the one before it passed.
   The `SEND_OTP_PATH` custom rule (5 per 10 min per IP) does not go
   away: without it Better Auth falls back to its built-in 3 per 60 s per
   IP on this path (`rate-limiter/index.mjs` default special rules), the
   shared-IP block this plan removes. It becomes a burst guard of
   `{ window: 60, max: 60 }` per IP (well above L4's 10 an hour plus
   proof-of-work retries, below L1's 120 a minute); not
   `emailOTP({ rateLimit })`, which would also change `/sign-in/email-otp`.
   `rate-limit.ts` exports its key helpers (address and network key) so
   tests can address a row. → verify: `rate-limit.int.test.ts`, red on
   main and green after (both runs shown): a send 59 s after the first is
   refused and one at 60 s goes through; the 6th send within an hour (each
   60 s apart) is refused and a send once that hour's window has ended
   goes through; the 11th send within a day is refused, a send just before
   the day window ends is still refused and one at its end goes through; a
   send refused by the 60 s rule leaves the `addr-hour:` and `addr-day:`
   counts unchanged; a send refused by the hour rule leaves `addr-day:`
   unchanged; an L2 refusal has the same status and body as a 429 from Better
   Auth's limiter and an `X-Retry-After` of exactly 60, 3600 or 86400
   (the refusing rule's window), also when the window has 1 s left; `A@Example.com` and
   `a@example.com` share keys, and so do `a+x@example.com` and
   `a@example.com` (while `a.b@example.com` and `ab@example.com` don't);
   the mail for `a+x@example.com` still goes to `a+x@example.com`; no `rate_limit` key contains the address in
   plain text (only `addr-*:` plus 64 hex characters); a row's
   `lastRequest` is its window end; through `auth.handler`, ten sends from
   one IP to ten addresses inside one minute all answer 200 (red on main:
   the 6th gets 429). Better Auth's limiter on the custom store, through
   `auth.handler` with `cf-connecting-ip` set to `203.0.113.7` and then to
   an IPv6 address: a send and a guest sign-in each write a `ba:` row of
   64 hex characters, and no `rate_limit` key or column contains either
   IP or the path in plain text (red on main: `203.0.113.7|/email-otp/…`);
   the 61st send from one IP inside 60 s gets Better Auth's own 429 (body
   as on main, `X-Retry-After` the seconds to the end of the window that
   started with the first send) and one after the window goes through;
   the guest sign-in rule refuses at its max within a fixed window that
   starts with the first sign-in, and 10 sign-ins over 59 minutes plus an
   11th at minute 61 go through (pinned to the fixed window); a request without the header uses `ba:` of
   `no-trusted-ip|<path>`. Better Auth's `deleteExpiredRows` no longer
   runs: a seeded expired row survives a request (once step 5 lands,
   `flushBackground()` before reading `rate_limit`); step 6 prunes it.
   If the installed Better Auth has no `customStorage`, the lead stops
   this part, keeps `storage: "database"`, and the PR body says so
   (fallback clause in step 6).
   Regression checks, green before and after: an invalid email and a
   non-sign-in OTP type create no row whose key starts with `addr-`,
   `net-` or `budget:` (a `ba:` row is expected); an address with a
   Kelvin sign (`rate-limit.int.test.ts:76` on main) counts as its
   lowercase form, asserted as both spellings giving one `addr-*` key. E2E: `e2e/second-device.test.ts` (before the second send at
   :55) and `e2e/delete-account.test.ts` (before `requestCode` at :139) end
   the address's `addr-min:` window in the database through the exported
   key helper (the e2e files already import `@/server`), so nothing is
   loosened in the app; `delete-account`'s `OTP_COUNTER` and its
   assertions at :140 and :158 name the three `addr-*` keys of the
   address, and the pending-code check at :141 stays. All e2e requests
   come from one network, so the lead counts the suite's code sends per
   run across both projects (number in the PR body); if it can reach 10
   within an hour, the e2e setup also ends the `net-hour:` window through
   the exported network key helper before each file that sends, so no
   e2e request ever gets `POW_REQUIRED` (it has no solver), and the full
   e2e run on both projects is green twice in a row (output shown).
2. L4 server side, per network, and the proof of work. `net-hour` up to 10
   normal; `net-day` hard stop at 100 (the limiter's 429). Proof of work is
   required when the stored `net-hour` count is 10 or more (the 11th send
   of the hour) or the stored `budget:<day>:all` count is above 135 (50 %
   of 270; at 135 no proof, at 136 a proof). Without a valid solution the hook throws an `APIError`
   403 with `code: "POW_REQUIRED"` and a `challenge` string in the body
   (the existing auth error shape plus one field; Better Auth's auth
   answers are not in `src/contracts`, as `errorKind` already shows, so no
   contract changes; a reviewer who reads it as one makes it an
   `/escalate`). The client answers in the `x-veidi-pow` header as
   `<challenge>.<nonce>`. A challenge is `base64url(JSON {id, bind,
   difficulty, exp})` plus `HMAC(k_pow, payload)`; it is bound to the
   address through `bind = HMAC(k_pow, id + "|" + lowercased address)`,
   never the `k_rl` key or any `addr-*` suffix (the payload is only
   base64url and the 403 comes before any count, so the `k_rl` key there
   would be a public address-to-pseudonym oracle), expires after 5 minutes (valid only while `now < exp`, so a challenge
   exactly 5 minutes old is refused and the prune, which deletes
   `pow-used:<id>` once `lastRequest = exp <= now`, can never reopen a
   used one), and is used once (a `pow-used:<id>` row). A valid solution means
   `SHA-256(challenge + "." + nonce)` starts with `difficulty` zero bits;
   the difficulty is a constant the lead calibrates to about 1 to 2 s on a
   mid-range phone through Web Crypto (measured numbers in the PR body).
   Order: a header, if present, is checked first (signature, expiry,
   binding, difficulty; not yet marked used). Then `net-hour` is consumed
   atomically and its returned count decides, so parallel requests can't
   all read a count under the threshold: a count of 11 or more, or a
   stored `budget:<day>:all` above 135, without a valid solution gets the
   403, and `net-hour` is decremented in the same transaction, so the
   request counts against nothing. With a valid solution the
   `pow-used:<id>` insert decides; a lost insert (a replay, or the losing
   one of two parallel requests) is answered like a missing header (403
   `POW_REQUIRED` with a fresh challenge) and `net-hour` is decremented in
   the same transaction; then `net-day` is consumed (the atomic
   hard stop), so one mailed code costs one count even when it took a
   challenge. The header is untrusted: at most
   512 characters, the HMAC checked in constant time
   (`crypto.subtle.verify`) before `JSON.parse`, the payload parsed with a
   Zod schema, and anything malformed answers like a missing header (403
   `POW_REQUIRED` with a fresh challenge, never a 500). `pow-used:<id>` is
   one `insert … on conflict do nothing` whose row count decides.
   The network counts before the address counts, so a sender past the
   network cap can't use up a stranger's address count → verify:
   `proof-of-work.test.ts` and `proof-of-work.int.test.ts`, red before and
   green after: a correct solution is accepted once and refused the second
   time; a solution with a changed payload, a wrong signature, one bit of
   difficulty short, a challenge bound to another address, one exactly 5 min old and one
   5 min + 1 ms old are each refused, and one 1 ms before `exp` is
   accepted; two parallel requests with the same solution give exactly one
   acceptance, the other gets 403 `POW_REQUIRED` with a fresh challenge,
   and `net-hour` afterwards equals its value before the pair plus one;
   a replay of an accepted solution leaves `net-hour` unchanged; a non-JSON payload and a valid-JSON payload
   of the wrong shape, each correctly signed with `k_pow`, are refused
   without throwing; no challenge payload contains the address or its
   `addr-*` suffix. The int cases that need a valid solution solve it in
   the test helper with synchronous `node:crypto` (no difficulty override
   in the app). Shared known-answer vector: one fixed
   (challenge, nonce, difficulty, digest) tuple written into both this
   test and the client's (step 3), asserted by both. `rate-limit.int.test.ts`
   (rows seeded through the exported key helpers where a count is the
   setup): from one IPv4 address the 11th send in an hour gets
   `POW_REQUIRED` with a challenge, goes through with a valid solution, and
   leaves `net-hour` at 11, not 12; with `net-day` seeded at 100 the next
   send is refused with the limiter's 429 even with a solution; two IPv6
   addresses in the same /56 share counts and one in a different /56 does
   not; a compressed and a fully written spelling of one IPv6 address give
   one key; `::ffff:1.2.3.4` and `1.2.3.4` give one key and
   `::ffff:5.6.7.8` another; after network A is capped, a send from
   network B goes through; a request with `cf-connecting-ip: A` and a
   varying `x-forwarded-for` counts against A; a request with only
   `x-forwarded-for` lands in the `unknown` keys; with `budget:<day>:all`
   at 135 a fresh network needs no solution and at 136 it does; a header
   with no dot, one that isn't base64url, one whose payload isn't JSON and
   one over 512 characters each answer 403 `POW_REQUIRED` with a fresh
   challenge; a send refused at the network step leaves the address counts
   unchanged; with `net-day` seeded at 99 the next send goes through and
   the one after is refused; 20 parallel sends from one fresh network
   give exactly 10 answers without `POW_REQUIRED` and 10 with it, and
   `net-hour` ends at 10; a `pow-used:` row written by a real acceptance
   has `lastRequest` equal to the challenge's expiry, and a
   `pruneExpired` run 1 ms before that keeps it (the same solution is
   still refused).
3. L4 client side. `sendCode` in `auth-actions.ts`: on a 403 with
   `POW_REQUIRED`, parse the body with a local Zod schema (the challenge is
   a string), solve it with `src/client/proof-of-work.ts`, and retry once
   with the header (`fetchOptions.headers`); a second `POW_REQUIRED` or a
   failed solve is `rate-limited` (existing copy, no new text). The solver
   runs in a module Worker (`new Worker(new URL("./proof-of-work.worker.ts",
   import.meta.url), { type: "module" })`), hashing with
   `crypto.subtle.digest`; where Worker can't start it solves on the main
   thread in chunks that yield between batches. The send button shows its
   existing sending state meanwhile. If the CSP from plan 28 blocks the
   Worker, add `worker-src 'self'` in `next.config.ts` and its case in
   `security-headers.test.ts` → verify: `proof-of-work.test.ts` (client;
   client code may not import `@/server`, `eslint.config.mjs:240`): the
   shared known-answer vector from step 2 holds (the client's digest of
   `challenge + "." + nonce` equals the vector's, and the vector's nonce
   meets its difficulty), and the solver finds a nonce that meets a test
   difficulty; the fallback path solves without `Worker`;
   `auth-actions.test.ts`, red before and green after: a `POW_REQUIRED`
   answer leads to exactly one retry carrying `x-veidi-pow`; a second
   `POW_REQUIRED` maps to `rate-limited`; a solver that rejects maps to
   `rate-limited` with no retry; a 403 `POW_REQUIRED` whose body has no
   `challenge` maps to `rate-limited` with no retry; a 429 still maps to
   `rate-limited`; `pnpm build && pnpm preview` and a browser check on the
   preview that a forced challenge completes, with no CSP report in the
   console (output in the PR body). The challenge is forced with real
   behaviour, never a request field or build flag: the check seeds
   `budget:<day>:all` at 136 in the preview's database (the exported
   budget-day helper names the row) and removes it after.
4. L3, global budget. `send-budget.ts` counts every mailed code in
   `budget:<day>:all` (max 270) and codes to addresses without an account
   in `budget:<day>:new` (max 150); over either cap the request gets
   the limiter's 429 and nothing is mailed. A new-address send raises both rows
   in one statement or one transaction, so a refusal by either cap raises
   neither. Existing-account sends are refused
   only at 270, so at least 120 a day stay for them. `<day>` is the budget
   day, which starts 30 minutes before Brevo's daily reset; the lead finds
   Brevo's reset time zone in Brevo's docs and puts it in one constant
   with the source link; if Brevo doesn't document it, assume midnight
   Europe/Paris and say so in the PR body for Bjarne to check in his
   Brevo account. Bound, named in the PR body under "For Bjarne": in the
   30 minutes between Veidi's reset and Brevo's, codes count in the new
   budget day but in Brevo's old day, so in the worst case Brevo's day
   sees 270 plus those codes and refuses mails until its reset; the
   offset is his decision ("a little before Brevo's"). At 80 % of 270 one alert mail goes to `OPERATOR_EMAIL`, as
   the report notification does (P9), through `src/server/mail.ts`, counts
   only, no address, once per budget day (`budget:<day>:alert` inserted on
   conflict do nothing); if `OPERATOR_EMAIL` is unset, a log line instead. Log lines (counts only)
   once each at 50, 80 and 100 % → verify: `send-budget.int.test.ts`, red
   before and green after: the 151st new-address send of a day is refused
   while an existing-account send still goes through; the 271st send of
   any kind is refused, and a new-address send refused at 270 leaves
   `budget:<day>:new` unchanged; with `now` passed in, a send 1 ms before
   the budget-day boundary counts in the old day and one at the boundary
   in the new day, checked on a winter-time date, a summer-time date and
   both clock-change dates of the reset zone: the boundary is 30 min
   before the zone's local reset, and a budget row's `lastRequest` is the
   next boundary (23 h or 25 h later on the change dates); the worst-case
   lifetime from the storage section is computed for the constant found
   and printed; the 150th new-address send and the 270th send of any
   kind go through; two concurrent sends at 269 give exactly one 200 and
   one 429; the `budget:<day>:all`, `:new`, `:alert` and `:log50` rows
   written by real sends have `lastRequest` equal to the budget day's end,
   and a `pruneExpired` run 1 ms before that end keeps the rows and the
   count (the next send counts on from it, and no second alert goes out); the alert mail is sent
   exactly once when the count crosses 216, also with parallel requests
   (two concurrent sends at 215); with `OPERATOR_EMAIL` unset no mail goes
   and one log line with counts only appears; each log line appears once;
   a refused request does not raise either count; budget rows contain no
   address. A failed Brevo call in the background is only logged (the
   learner already saw "sent", and L2, `net-hour` and L3 are spent): named
   under "For Bjarne" in the PR body as a consequence of the decided
   `ctx.waitUntil` design. For the beta this refusal stays the limiter's 429 (blocked.md "32
   mail-cap new-address cap and L8 wording" (1) A, decided). The change
   to a uniform "sent" with no mail before the public switch (B) is not
   built here: the PR body names it under "For Bjarne" as the
   pre-public-switch follow-up, with its copy still to come from him.
5. L0 and the background mail. In `index.ts`: Better Auth's
   `advanced.backgroundTasks.handler` is `runInBackground` from
   `src/server/background.ts` (the request's `ctx.waitUntil` from
   `getCloudflareContext` on Workers; elsewhere the promise is tracked and
   errors are logged, and `flushBackground()` awaits them in tests), so
   `sendVerificationOTP` no longer delays the answer.
   `send-gate.ts` decides in the `before` hook, after L4 and L2 and before
   L3: in public mode every valid request may be mailed; in invite mode
   only an address with a non-guest account, a request whose invite cookie
   is usable (`isInviteUsable`), or a request with a guest session (as
   `gateUserCreate` checks it). A request that is not admitted is answered
   by the `before` hook itself with the send route's own answer
   (`ctx.json({ success: true })`): a hook that returns a non-`context`
   value ends the request there (`runBeforeHooks` and its caller in
   `node_modules/better-auth/dist/api/dispatch.mjs`), so the endpoint never
   runs and no code is stored, replaced or deleted for that address. A
   `WeakSet` on the hook's context would not work: the hook gets a spread
   copy, the endpoint `internalContext`. Such a request still counts
   against L4 and L2 (the gate runs after them, so the answers stay the
   same for every address); it does not count against L3. The steps the mailed path does that the other doesn't are the L3
   budget consume, the alert check and the code insert (a few statements,
   not one);
   A4 already lets invite mode show that an address has an account, so
   that small timing gap reveals nothing A4 doesn't. If the hook's answer
   can't match a mailed answer's status, body and headers, `/escalate`. L3
   counts only requests that are mailed. Every Better Auth call site that goes
   through `runInBackgroundOrAwait` and that Veidi reaches is listed in the
   PR body with why running it in the background is safe → verify:
   `send-gate.int.test.ts` and `background.test.ts`, red before and green
   after: in invite mode a request for an unknown address answers with
   the same status, body and headers as a mailed one, mails nothing,
   leaves no `verification` row for it, and leaves `budget:<day>:all` and
   `budget:<day>:new` unchanged, in each of these five cases: without
   cookie or session; with an invite cookie for a code that doesn't
   exist (the cookie `/invite/<anything>` sets); with an invite cookie for
   a spent code; with a signed-in non-guest session of another account;
   and for an address that belongs only to a guest user (never a
   non-guest account) without cookie or session. Each of these is red
   against a gate that only checks the cookie is present or any session
   exists (the lead shows that run); an invitee's
   pending code survives a later not-admitted request for the same address;
   a not-admitted request 59 s after another for the same address gets
   the same 429 as an admitted one and raises `net-hour`;
   with a
   usable invite cookie, with a guest session, and for an existing account
   it mails once; in public mode an unknown address is mailed; with a
   `sendMail` stub that never settles, the answer still arrives (the mail
   is in the background) and `flushBackground()` sees the pending promise;
   a failing `sendMail` is logged with a reason and not thrown to the
   client; with `getCloudflareContext` stubbed to return a `ctx`, the
   promise is handed to `ctx.waitUntil` and not tracked (so
   `flushBackground()` doesn't see it). Regression check, green before and after: `email-otp.int.test.ts`
   sign-in with a mailed code still works (`flushBackground()` before
   reading the mail).
6. Leftovers, prune, rows. `deleteEmailLeftovers` deletes the address's
   `addr-*` rows by recomputing their keys (and any old plain
   `email-otp:<email>` row still in the table). `pruneExpired` deletes
   rows whose key starts with `addr-`, `net-`, `budget:`, `pow-used:` or
   `ba:` once `lastRequest <= now`, and every other row at today's cutoff
   (`now − 1 h`), which is what makes "within two days" hold (storage
   section). L8's counter sentence and L11's parenthetical become "Abuse
   counters hold a pseudonymised form of the email address and network,
   deleted within two days" (L8) and "(pseudonymised, deleted within two
   days)" (L11); the export comment on line 2 says the same. If step 1
   fell back to Better Auth's database store, L8's sentence ends instead
   "…deleted within two days, and the network address in plain form for
   up to a day", L11 the same, and the PR body says why. The
   orchestrator passes the bound to plan 33 → verify:
   `src/app/api/account/route.int.test.ts` and
   `retention-leftovers.int.test.ts`: after a delete no `addr-*` row of the
   address remains, red before and green after; `retention-prune.int.test.ts`
   new cases: an `addr-day:` row whose window ended 1 ms before the run is
   pruned (red before: main keeps it for an hour), as are a `net-day:`, a
   `budget:`, a `pow-used:` and a `ba:` row in the same state; a `ba:` row
   still in its window is kept; an `addr-day:` row
   whose window ends 1 ms after the run (first written 24 h − 1 ms
   before the run) is kept; regression checks green before and after: a Better Auth
   `<ip>|<path>` row 1 h + 1 ms old is pruned and one 59 min old is kept; `e2e/delete-account.test.ts` asserts that no `rate_limit` row
   whose key starts with `addr-` exists after the delete in a run where
   this test is the only one that used that address (its own fresh
   address), green on both projects (output shown);
   `grep -n "about an hour" docs/decisions.md src/app/api/export/route.ts`
   prints nothing.
7. Note for plan 19 and Bjarne, no code: the L1 dashboard rule (exact
   expression, 20 requests per 10 s per IP on POST `/api/auth/*`, 10 s
   block, the free plan's one rule), the guest sign-in limit note, and the
   L2 lockout lever (L2 counts every request for an address, also ones L0
   won't mail, so ten requests a day for a known address from a few
   networks keep its owner from a log-in code on a new device for that
   window; the numbers are his decision), and next to it the reserve
   limit (the 120 a day kept for existing accounts holds only against
   senders who don't know account addresses: 27 known addresses at 10 a
   day from three networks use all 270), go in the PR body under "For
   Bjarne" → verify: the PR body has all four.
8. Invite route. The redirect no longer uses `request.url` or the Host
   header: it is `new URL("/", env.BETTER_AUTH_URL)` (no `//` with a
   trailing slash or path). `BETTER_AUTH_URL` is optional outside
   production (`src/server/env.ts`, plan 35's file, unchanged here), so
   when it is unset the route falls back to the request origin; that only
   happens in local dev and CI, where the Host is the preview's own. The
   `code` parameter goes through a Zod schema (1 to 64 characters); a code
   that fails it gets the same redirect without a cookie.
   `INVITE_COOKIE` becomes `__Host-veidi_invite` (Secure, `path=/`, no
   Domain), and every reader and the deletion in `invite-gate.ts` use the
   constant → verify: `route.int.test.ts` red before, green after: with
   `env.BETTER_AUTH_URL` set in the test (as
   `src/app/api/reports/route.int.test.ts:53` does), a request whose URL
   origin is `https://evil.example` gets exactly `Location:
   <BETTER_AUTH_URL>/`; with `https://veidi.app/` (trailing slash) set,
   `Location` is `https://veidi.app/`; the set cookie starts with
   `__Host-veidi_invite=` and has `Secure` and `Path=/` and no `Domain`.
   Regression checks, green before and after: a 65-character code gets the
   redirect and no cookie; with `BETTER_AUTH_URL` unset the redirect goes
   to the request origin. `invite-gate.int.test.ts` passes with the new
   name and asserts the expiring Set-Cookie of a spent invite has
   `Secure`, `Path=/` and no `Domain`; `pnpm exec playwright test
   e2e/invite-gate.test.ts` green on both projects (output shown). With L0
   (step 5) its unknown-email case at :110-121 no longer gets a code, so
   it becomes: an unknown email in invite mode on the log-in screen
   reaches the code screen, no mail is logged for it, and no user exists.
   The "invite-only for now" line is then no longer reached from the
   log-in screen; that follows from L0's "answer exactly as if sent" and
   is named in the PR body for Bjarne.
9. Grammar-note HTML. `validate.ts` rejects any tag other than `b`, `i`,
   `p`, `table`, `tr` and `td` in the HTML fields (lesson `grammar` and
   `sound.note`), and any attribute on them, with an error line naming the
   unit, the id and the tag. Strict: every `<` in those fields must begin
   one of the twelve exact strings built from the one constant (`<b>`,
   `</b>`, … `</td>`). The list binds C9: a tag C9 needs is added to the
   constant by C9 or escalated → verify: `validate.test.ts` cases red
   before, green after, one per field, each asserting the error line names
   the unit, the id and the tag: `<script>`, `<img src=x>`, `<b onclick=x>`,
   `<IMG SRC=x ONERROR=y>`, `<b/onclick=x>`, `<svg/onload=x>`, a tag split
   over a newline, `<img src=x onerror=y <p>`; regression check green
   before and after: a note using all six plain tags gives none;
   `pnpm content:check` green on the current `content/`.
10. Lint rule. In `route-handler-guard`, a handler in a file under
    `src/app/api/admin/` must call `requireFreshAdmin`; `requireAdmin`
    alone is reported there with a new messageId → verify:
    `veidi-plugin.test.ts` with a `filename` under `src/app/api/admin/`:
    red before, green after: an admin handler with only `requireAdmin` is
    reported with the new messageId (named in the test); regression checks
    green before and after: an admin handler with only `requireSession`
    and one with no guard are reported with their existing messageIds,
    `requireFreshAdmin(req, await requireAdmin(req))` in an admin file is
    not reported, a non-admin handler with `requireSession` is not;
    `pnpm lint` green on the repo.
11. Gates → verify: `bash scripts/ci-local.sh` green; the full e2e suite
    green on both projects (`pnpm exec playwright test`, summary in the PR
    body); CI green.

## Done when

- Every verify holds; each case marked red-before is red on main's code
  and green after, the marked regression checks are green on both.
- No `rate_limit` row names an address or IP in plain text, Better
  Auth's own rows included (or, if the custom store wasn't possible, the
  PR body says so and L8 carries the fallback clause), and no window is
  cut short by the prune.
- In invite mode no code goes to an address that can't sign in, with the
  same answer as a mailed code.
- One address gets at most 10 codes per daily window, one network at most
  100 (above 10 an hour only with a proof of work), and Veidi mails at most 270 codes
  a day, at most 150 of them to addresses without an account.
- L8, L11 and the export comment say "pseudonymised, deleted within two
  days"; the PR body has the L1 note and the Brevo reset source.
- CI green; the four-lens review has no blocking findings.

## Commits

`fix(server): pseudonymised per-address and per-network send limits` ·
`fix(server): proof of work above the network threshold` ·
`fix(client): solve the send-code proof of work in a worker` ·
`fix(server): daily mail budget with a reserve for accounts` ·
`fix(server): mail codes only where sign-in can succeed, in the background` ·
`fix(server): invite route without the Host header, a schema and a __Host- cookie` ·
`fix(content): grammar notes allow six plain tags` ·
`fix(harness): admin handlers need the freshness guard`.
