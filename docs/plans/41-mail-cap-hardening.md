# 41 mail-cap-hardening

Wave 8 · depends on 39 (merged) · lane `server` · branch `pr/41-mail-cap-hardening` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/41-mail-cap-hardening` changes the order of two checks in the
send-code hook and the way two places read the invite cookie; its verifies
(the red run on today's code and the green run after, per case) go in that
PR's body.

## Goal

Plan 32's two security notes (the `### Review: security` comment on PR
#116) are fixed. Decided by Bjarne on 2026-10-02 (blocked.md "orchestrator
morning decisions", item 3b); nothing else from PR #116's "For Bjarne" list
is in scope.

1. **CSRF before the counters.** A code request that the send route's CSRF
   check refuses spends nothing: no network count, no address count, no
   budget, no used challenge.
2. **The invite cookie through the invite schema.** Both places that read
   the invite cookie parse it with the schema the invite route uses (1 to
   64 characters, no NUL). A value that fails it counts as no cookie.

No limit, window, key, status code, body, header or copy changes. No
contract change, no dependency, no schema change. Line numbers below are
`main` at `e86c999`.

### The order of checks today

A `POST /api/auth/email-otp/send-verification-otp` passes, in this order:

1. The body cap in the route handler (400 `bad_request`).
2. Better Auth's own limiter, in `onRequest`
   (`node_modules/better-auth/dist/api/index.mjs:172`): the burst guard,
   one `ba:` row per IP and path, 60 per 60 s.
3. Better Auth's router check (`originCheckMiddleware`, same file,
   159-162): it validates `Origin` only for a request with a `Cookie`
   header.
4. The before hook, `limitCodeSend` in `src/server/auth/index.ts:61-94`:
   a. the type must be `sign-in` (66-70, else 400 `Invalid OTP type`);
   b. no valid email: return, the endpoint answers (73-76);
   c. `consumeNetworkSend` (82): `net-hour:`, `pow-used:`, `net-day:`;
   d. `consumeAddressSend` (84): `addr-min:`, `addr-hour:`, `addr-day:`;
   e. `admitCodeSend` (89); a request that is not admitted is answered by
      `answerAsSent` (90), which runs the CSRF check and then answers
      "sent";
   f. `consumeBudgetSend` (92): `budget:<day>:all`, `budget:<day>:new` and
      the marker rows.
5. The endpoint, whose first step is its own CSRF check (`use:
   [formCsrfMiddleware]`,
   `node_modules/better-auth/dist/plugins/email-otp/routes.mjs:77`), then
   the code is stored and mailed.

So a request without a `Cookie` header that the CSRF check refuses (a
foreign or null `Origin`, a foreign `Referer`, or a cross-site navigation)
gets its 403 in step 5 or 4e, after 4c, 4d and, on the mailed path, 4f.
Measured
on today's code, from an empty `rate_limit` table: such a request for an
address with an account leaves `net-hour` 1, `net-day` 1, the three `addr-`
rows at 1 and `budget:<day>:all` 1, and mails nothing. With a `Cookie`
header step 3 refuses first and only the `ba:` row exists.

### The order after

The same, with one step moved: the CSRF check runs in `limitCodeSend`
between 4b and 4c, for every request that reaches the counters, and
`answerAsSent` no longer runs it. Steps 1 to 3, 4a, 4b and 5 are untouched.
It stays after 4a and 4b so that a request with another type still gets
its 400 and an invalid email is still answered by the endpoint, as today.

Two things follow, and both are meant:

- The `ba:` row still counts every request, refused or not. It is Better
  Auth's limiter in front of everything (step 2), not one of the hook's
  counters, and this plan does not move it.
- A request that fails the CSRF check and is also over a limit now gets
  the CSRF 403 where it got the limit's answer (403 `POW_REQUIRED` or the
  429) before. Each answer is unchanged, byte for byte. Which of two
  refusals such a request sees is the one thing that changes, and it is
  what "the CSRF check runs first" means.

Plan 32's tests of the order stay as written and green: network before
address (`src/server/auth/rate-limit-network.int.test.ts:327`), minute,
hour, day (`src/server/auth/rate-limit.int.test.ts:125-162`), the gate
after the address rule (`src/server/auth/send-gate.int.test.ts:219`), and
the CSRF cases (`send-gate.int.test.ts:236-282`). Those CSRF cases empty
`rate_limit` before each request and read no counter, which is why they
pass on today's code; the cases that read the counters are new, in a new
file.

### The invite cookie today and after

Two readers: `admitCodeSend` (`src/server/auth/send-gate.ts:53-54`) and
`gateUserCreate` (`src/server/auth/invite-gate.ts:52-53`). Both hand the
value of `ctx.getCookie(INVITE_COOKIE)` to `isInviteUsable`
(`src/server/access.ts:42-48`) as it is. better-call URL-decodes a cookie
value that holds a `%`
(`node_modules/.pnpm/better-call@1.4.0_zod@4.6.5/node_modules/better-call/dist/utils.mjs:60`),
so `__Host-veidi_invite=a%00b` arrives as `a`, NUL, `b`. The schema is
`codeSchema` in `src/app/invite/[code]/route.ts:13-17`, private to the
route; `src/server` may not import from `src/app` (`eslint.config.mjs`,
boundaries).

Measured on today's code, in invite mode:

| Cookie value | Code request, unknown address | Guest sign-in |
| --- | --- | --- |
| none, empty, or an unknown code | 200 `{"success":true}`, no mail | 403 `signup_closed` |
| `a%00b` | 500, empty body (Postgres refuses the parameter) | 500, empty body |
| 65 characters, a usable invite row with that code exists | mailed | 200, a user is created |

After: the second and third row answer exactly like the first. A code
request for an address with an account is mailed whatever the cookie holds
(`hasAccount` answers first), today and after.

## Owns

- `src/server/auth/index.ts`: `limitCodeSend` and `answerAsSent` only.
- `src/server/auth/send-csrf.int.test.ts` (new): the refusals from an
  empty table and the regression cases of step 1.
- `src/server/auth/send-csrf-limits.int.test.ts` (new): the four cases
  of step 1 that seed counters. A file of its own, because each test file
  needs its own copies of the helpers (the existing test files are off
  limits) and one file would pass the 300 lines `max-lines` allows.
- `src/server/access.ts`: the invite code schema, which moves here and is
  exported; nothing else in the file.
- `src/app/invite/[code]/route.ts`: the schema's definition goes and its
  import comes; nothing else.
- `src/server/auth/send-gate.ts`: the cookie read in `admitCodeSend` only.
- `src/server/auth/invite-gate.ts`: the cookie read in `gateUserCreate`
  only.
- `src/server/auth/invite-cookie.int.test.ts` (new).

## Off limits

- Every existing test file. None is edited: the new cases go in the
  three new files, because `src/server/auth/send-gate.int.test.ts` has 298 of
  the 300 lines `max-lines` allows.
- `src/contracts/**`, `src/server/auth/rate-limit.ts`,
  `src/server/auth/send-budget.ts`, `src/server/auth/proof-of-work.ts`,
  `src/app/api/auth/[...all]/route.ts`, `src/server/admin/path-param.ts`
  (a second schema of the same shape for admin paths; it stays as it is),
  `src/client/**`, `src/components/**`, `e2e/**`, `docs/decisions.md`,
  `eslint.config.mjs`.
- Any limit, window or key, any status code, body, header or copy string.
- The rest of PR #116's notes: the public-mode 429 for a new address, the
  old `veidi_invite` cookie name, the Worker guard in the solver, the
  test notes.
- Needing any of these is an `/escalate`.

## Read first

- The `### Review: security` and `### Review: correctness` comments of PR
  #116 (`gh pr view 116 --comments`).
- `docs/plans/32-mail-cap.md`: the five layers, "How the counters are
  stored" (keys, windows, the refusal answer) and step 5 (L0).
- `src/server/auth/index.ts` (the before hook), `send-gate.ts`,
  `invite-gate.ts`, `rate-limit.ts` (`consumeNetworkSend`,
  `consumeAddressSend`, the key helpers), `send-budget.ts`
  (`consumeBudgetSend`, `budgetKeys`, `budgetDayEnd`),
  `src/server/access.ts`, `src/app/invite/[code]/route.ts`.
- `src/server/auth/send-gate.int.test.ts`: the helpers (`answerOf`,
  `count`, `budget`, 51-82) and the CSRF cases (236-282), which switch
  Better Auth's checks on with `skipOriginCheck = false`; under a test
  runner they are off. `src/server/auth/rate-limit-network.int.test.ts`
  (`seed`, 81-87) and `src/server/auth/proof-of-work.int.test.ts`
  (`challengeOf`, `solve`, 49-75, and `SOLVE_TIMEOUT_MS`, 26 and 101: a
  solve has a long tail, and vitest's default of 5 s flaked).
- `node_modules/better-auth/dist/api/middlewares/origin-check.mjs`
  (`formCsrfMiddleware`, `validateFormCsrf`, 123-153) and
  `runBeforeHooks` in `node_modules/better-auth/dist/api/dispatch.mjs`.
- `.claude/rules/api.md`, `.claude/rules/tests.md`.
- `docs/audits/2026-10-01-security.md`: CSRF-03 and R24.

## How a test reads the rows

Every counter is a `rate_limit` row (`key`, `count`, `lastRequest` = the
window's end). The keys come from exported helpers, so a test names a row
without knowing the HMAC:

- `networkKeys(ip)` → `hour`, `day` (`net-hour:`, `net-day:`);
- `addressKeys(email)` → `minute`, `hour`, `day` (`addr-min:`,
  `addr-hour:`, `addr-day:`);
- `budgetKeys(now)` → `all`, `new`, `log50`, `log80`, `alert`, `log100`
  (`budget:<day>:…`); `budgetDayEnd(now)` is their `lastRequest`;
- `betterAuthKey("<ip>|/email-otp/send-verification-otp")` → the `ba:`
  row;
- `pow-used:<challenge id>` has no helper: a test selects rows whose key
  starts with `pow-used:`.

The new files set up like `send-gate.int.test.ts`: `Date` faked at a
fixed `T0`, `sendMail` mocked, `resetDatabase()`, invite mode, one saved
account (`member@example.com`), and `flushBackground()` before any read of
mails or rows. "The answer" is status, body text and sorted headers, as
`answerOf` gives it.

"The app's own origin" is `new URL(env.BETTER_AUTH_URL ??
"http://localhost:3000").origin`, read in the file's setup and used for
the request URL and, where a case says so, for the `Origin` header. With
the checks on, Better Auth trusts `BETTER_AUTH_URL`'s origin when it is
set and the request URL's origin when it is not (measured both ways on
today's code: that `Origin` is answered 200 and mailed, the other one 403
`INVALID_ORIGIN`). A file that hard-codes `http://localhost:3000` is red
in a checkout whose env sets another URL.

## Steps

1. The CSRF check before the counters. In `limitCodeSend`, the check that
   `answerAsSent` makes today (`index.ts:50-54`: `formCsrfMiddleware`,
   called as the endpoint calls it, and nothing without a request) moves
   to a place after the email is known to be valid (76) and before
   `consumeNetworkSend` (82). It throws its own 403, as today.
   `answerAsSent` only answers.
   → verify: `pnpm test:int src/server/auth/send-csrf.int.test.ts` and
   `pnpm test:int src/server/auth/send-csrf-limits.int.test.ts`, each run
   once on today's code and once after, both outputs shown. Both files
   switch the checks on (`skipOriginCheck = false`, back to `true` after
   each case) and send from `cf-connecting-ip: 203.0.113.9` with no
   `Cookie` header unless a case says so. Every case starts from an empty
   `rate_limit` table plus the rows it names. The four refusals: (R1)
   `Origin: https://evil.example`; (R2) no `Origin`, `Referer:
   https://evil.example/x`; (R3) `Sec-Fetch-Site: cross-site` with
   `Sec-Fetch-Mode: navigate`; (R4) `Origin: null`. The three targets:
   (T1) the account's address in invite mode; (T2) an unknown address in
   public mode; (T3) an unknown address in invite mode.
   `send-csrf.int.test.ts`, 14 tests. Red on today's code, green after:
   - "a refused request leaves no counter and no budget row", one test
     for each of the nine pairs of R1 to R3 and T1 to T3 (`it.each`): the
     answer is status 403, headers exactly `content-type:
     application/json`, body exactly
     `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` for R1 and R2
     and `{"message":"Cross-site navigation login blocked. This request
     appears to be a CSRF attack.","code":"CROSS_SITE_NAVIGATION_LOGIN_BLOCKED"}`
     for R3; `rate_limit` then holds exactly one row, the `ba:` row of
     this IP and path, with count 1; no `verification` row exists;
     `sendMail` was not called. (Today the table also holds `net-hour:`,
     `net-day:` and the three `addr-` rows, plus `budget:<day>:all` for
     T1 and T2 and `budget:<day>:new` for T2.)
   - "a request with a null origin is refused before it counts": R4 with
     T1. Status 403, body exactly `{"message":"Missing or null
     Origin","code":"MISSING_OR_NULL_ORIGIN"}`, the same headers, and
     only the `ba:` row. (Today the same answer, with `net-hour:`,
     `net-day:`, the three `addr-` rows and `budget:<day>:all` at 1.) This
     is the fourth way through `validateFormCsrf`; it turns red for a
     build that compares the origin by hand and does not call
     `formCsrfMiddleware`.
   Regression, green on today's code and after, in the same file:
   - R1 with `Cookie: a=b`, T1: the 403 `INVALID_ORIGIN` above and only
     the `ba:` row.
   - R1 with `type: "email-verification"`: status 400, body exactly
     `{"message":"Invalid OTP type"}`, only the `ba:` row. This turns red
     if the check is put above the type check.
   - R1 with the email `not-an-email`: the 403 `INVALID_ORIGIN` above and
     only the `ba:` row.
   - T1 with the app's own origin as `Origin`: status 200, body exactly
     `{"success":true}`, headers exactly `content-type: application/json`,
     one mail, and `net-hour:` 1, `net-day:` 1, the three `addr-` rows 1,
     `budget:<day>:all` 1. This turns red if the moved check refuses an
     honest request or the counters stop counting.
   `send-csrf-limits.int.test.ts`, 4 tests, all red on today's code and
   green after:
   - "a refused request leaves seeded counts and windows as they were":
     T2 with R1, after seeding `net-hour:` 3 and `net-day:` 3 of the IP,
     `addr-hour:` 2 and `addr-day:` 2 of the address (windows open, no
     `addr-min:` row), `budget:<day>:all` 134 and `budget:<day>:new` 7
     (134, because above 135 every send needs a proof of work and the
     request would stop at the network step).
     After the request each of the six rows has the same `count` and
     `lastRequest`; there is no `addr-min:` row; none of
     `budget:<day>:log50`, `:log80`, `:alert`, `:log100` exists;
     `sendMail` was not called. (Today: 4, 4, 3, 3, an `addr-min:` row,
     135, 8, and the `log50` row. Of the four marker rows only `log50`
     can appear at this count, so only it is proven; all four are written
     by the one `reportMarks` call inside `consumeBudgetSend`, which the
     unchanged `budget:<day>:all` shows was not reached. The PR body says
     it this way and does not claim four proofs.)
   - "a refused request does not use up a solved challenge", with `{
     timeout: 60_000 }` as `proof-of-work.int.test.ts` has it: with
     `net-hour:` seeded at 10, a T1 request with the app's own origin as
     `Origin` gets 403 `POW_REQUIRED`; its challenge is solved in the test
     with `node:crypto`; the same request with `x-veidi-pow` and R1 gets
     the 403 `INVALID_ORIGIN`; no row whose key starts with `pow-used:`
     exists and `net-hour:` is 10; the same header with the app's own
     origin then answers 200 and one mail goes out. (Today the refused
     request writes the `pow-used:` row and the honest retry gets
     `POW_REQUIRED`.)
   - "the CSRF refusal comes before the proof of work": only `net-hour:`
     seeded at 10; T1 with R1 and no solution gets the 403
     `INVALID_ORIGIN` above and `net-hour:` stays 10. (Today 403
     `POW_REQUIRED`.)
   - "the CSRF refusal comes before the address rule", a test of its own
     with no network row seeded: only the `addr-min:` row of the address,
     at count 1 in its window; T1 with R1 gets the same 403 and the row
     stays at 1, with no `net-hour:` row. (Today 429 with `X-Retry-After:
     60`, the row at 2 and `net-hour:` 1.)
   And: `awk '/^async function answerAsSent/,/^}/'
   src/server/auth/index.ts | grep -c formCsrfMiddleware` prints `0`
   (today `1`).
2. The invite cookie through the schema. `codeSchema` moves from the
   invite route to `src/server/access.ts`, next to `INVITE_COOKIE`, as the
   exported `inviteCodeSchema`, unchanged (string, 1 to 64 characters, no
   U+0000). The route imports it. `admitCodeSend` and `gateUserCreate`
   parse the cookie value with it (`safeParse`) and treat a failure like
   a missing cookie: `admitCodeSend` returns `null` without asking the
   database, `gateUserCreate` throws `closed()`. The value stored on a new
   user is the parsed one.
   → verify: `pnpm test:int src/server/auth/invite-cookie.int.test.ts`,
   9 tests, each run once on today's code and once after, both outputs
   shown. All cases in invite mode, with the checks off as under any test
   run. Every request has a `cf-connecting-ip` of its own, as `post` in
   `send-gate.int.test.ts:30-45` gives it, and a row is read under the IP
   of the request the case is about. `LONG` is 65 times `a`, `FULL` is
   64 times `a`; where a case says "usable", the test inserts an `invite`
   row with that code and `maxUses` 5.
   Red on today's code, green after:
   - "a code request with a NUL in the invite cookie is answered as
     sent": `Cookie: __Host-veidi_invite=a%00b`, unknown address. The
     answer equals the answer to a request without a cookie for a second
     unknown address, and both are status 200, body `{"success":true}`,
     headers `content-type: application/json`; no mail, no `verification`
     row for the address, `budget:<day>:all` and `:new` do not exist, and
     the `net-hour:` row of the cookie request's own IP and the three
     rows of its address are at 1, as for any request that is not
     admitted. (Today: 500, empty body.)
   - "a code request with a 65-character invite cookie is answered as
     sent, even when such a code is usable": `LONG` usable, cookie
     `LONG`, unknown address. Same assertions. (Today: mailed, a
     `verification` row, `budget:<day>:all` 1 and `:new` 1.)
   - "a guest sign-in with a NUL in the invite cookie is closed": `POST
     /sign-in/anonymous` with `a%00b`. The answer equals the answer to
     the same request without a cookie: status 403, body exactly
     `{"message":"signup_closed","code":"signup_closed"}`; the `user`
     table holds only the seeded account. (Today: 500, empty body.)
   - "a guest sign-in with a 65-character invite cookie is closed, even
     when such a code is usable": `LONG` usable, cookie `LONG`. Same 403;
     no new user; the invite's `uses` is 0. (Today: 200, a user, `uses`
     1.)
   - "an email sign-up with a 65-character or a NUL invite cookie is
     closed", one test per cookie (`it.each`), for the second way into
     `gateUserCreate`: `LONG` and `FULL` usable; a code request for a new
     address with cookie `FULL` is mailed; `POST /sign-in/email-otp` with
     that code and the cookie `LONG`, or `a%00b`, gets the answer the
     same request without a cookie gets (a third address, set up the same
     way): status 403, body exactly
     `{"message":"signup_closed","code":"signup_closed"}`; no user row
     for the address; `uses` of `LONG` is 0. (Today: `LONG` 200 with a
     user and `uses` 1; `a%00b` 500, empty body.)
   Regression, green on today's code and after, in the same file:
   - `FULL` usable, cookie `FULL`, unknown address: mailed once,
     `budget:<day>:all` 1 and `:new` 1 (64 characters still pass).
   - `FULL` usable, cookie `FULL`, guest sign-in: 200, the new user's
     `inviteCode` is `FULL`, the invite's `uses` is 1.
   - cookie `a%00b`, the account's address: status 200, one mail.
   And: `grep -rn "max(64)" src/app/invite src/server/access.ts
   src/server/auth` prints exactly one line, in `src/server/access.ts`
   (today one line, in the route); `grep -rln "inviteCodeSchema" src`
   lists exactly `src/app/invite/[code]/route.ts`,
   `src/server/access.ts`, `src/server/auth/invite-gate.ts` and
   `src/server/auth/send-gate.ts`; `pnpm test:int
   "src/app/invite/[code]/route.int.test.ts"` is green with the file
   unedited (its 65-character, empty and NUL cases prove the moved schema
   is the same one).
3. Nothing else moved → verify: `git diff --name-status main...HEAD -- .
   ':!docs'` prints exactly eight lines: `M` for
   `src/app/invite/[code]/route.ts`, `src/server/access.ts`, `src/server/auth/index.ts`,
   `src/server/auth/invite-gate.ts` and `src/server/auth/send-gate.ts`,
   `A` for the three new test files. The three new files report 14, 4 and
   9 tests, none skipped. `pnpm test:int` (the whole project) is green on
   `main` and on the branch, both summaries shown, and the branch's test
   count is `main`'s plus 27, with no existing test file in the diff:
   every limit and answer test of plan 32 passes as written. `pnpm
   typecheck`, `pnpm lint` and `pnpm knip` are green.

## Done when

- Every verify holds: each case marked red is red on today's code and
  green after, each regression case is green on both, outputs in the PR
  body.
- A code request the CSRF check refuses leaves `net-hour:`, `net-day:`,
  `addr-min:`, `addr-hour:`, `addr-day:`, `budget:<day>:all`,
  `budget:<day>:new` and `pow-used:` untouched, each shown by a case
  that reads it, and writes no marker row (`log50` shown; the other three
  come from the same call, which is not reached).
- An invite cookie over 64 characters or with a NUL is answered like a
  missing one, on the code request and on user creation, and reaches no
  database statement.
- No existing test file is in the diff, and no answer changed: the 200
  "sent", the 429, the 403 `POW_REQUIRED`, the 403 CSRF answers, the 400
  `Invalid OTP type` and the 403 `signup_closed` are byte for byte what
  they were.
- The PR body says, under "For Bjarne": (1) a request that fails the CSRF
  check and is over a limit now sees the CSRF 403 where it saw the limit's
  answer; (2) the `ba:` burst row still counts refused requests; (3)
  refused requests are no longer held back by the network rule (a proof
  of work above 10 an hour, 100 a day), only by the `ba:` row (60 per 60
  s per IP) and the edge rule L1, and Better Auth writes one error log
  line per refusal that quotes the caller's `Origin` or `Referer`
  (`origin-check.mjs:114` and `:143`), so one IP can cause about 86,400
  such lines a day where it could cause about 100. Nothing is mailed or
  counted for them; it is log volume only.
- `bash scripts/ci-local.sh` green.
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`, which also runs the full e2e suite through
  `bash scripts/e2e.sh`; this is plan 39's gate, there is no hosted CI run
  on a PR any more).
- The three-lens review has no blocking findings.

## Commits

`fix(server): check CSRF before a code request is counted` ·
`fix(server): read the invite cookie through the invite code schema`.

Two commits, fewer than the usual three: the plan is two small fixes, each
with its tests in the same commit so that each commit is green on its own.
