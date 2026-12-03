# Loading hang, 2026-10-01

Written by a Claude Opus agent under plan 30.

Plan 30. A learner page sometimes stays on its Loading skeleton for good.
This file says what was seen, how it was reproduced, what the trace and the
logs show, and how far the cause is pinned.

Short version: the hang is on the server. The browser sent
`GET /api/auth/get-session`, the Worker started on it and never answered.
It happened once in the 600 runs of step 1 and not again in about 34,000 further
database requests, so the first cause is not pinned. A second failure in the
same runs, two 500 answers, is a different thing: the shared Postgres
container was full.

What is fixed is the learner's side of both. The page no longer waits for
good: a session check that has not answered after 8 seconds, or that failed,
is asked again with the skeleton still showing. The stalled request itself
stays open in the Worker. See "Fix".

Evidence is kept in the main checkout under
`.claude/review-assets/30-loading-hang/` (gitignored). File names below are
in that folder. All times are UTC.

## What was observed

`docs/plans/blocked.md`, "18 e2e · 2026-10-01 07:10": twice in about 50 local
e2e runs a learner page stayed on the skeleton, once `/session` on WebKit and
once `/` on Chromium. Both came right after a navigation while an events POST
was in flight. The preview's log showed the page's `GET /` and no
`GET /api/auth/get-session` after it. There was no trace.

That log reading is explained now. wrangler prints a request when it
completes. A request that never completes never gets a line, so "no line" did
not mean "not sent".

## How it was reproduced

Two commands, each for both projects, against the OpenNext preview of main's
code:

```
pnpm exec playwright test -c <wrapper config> e2e/offline.test.ts --repeat-each 100 --trace on --reporter=list,json
pnpm exec playwright test -c <wrapper config> e2e/loading-hang.test.ts --repeat-each 100 --trace on --reporter=list,json
```

The wrapper config imports `playwright.config.ts` and changes one thing: the
preview runs on port 8830 (inspector 9330) instead of 8799. Another worktree's
preview may be on 8799, and Playwright would reuse it, with that worktree's
code and database. The plan forbids changing `playwright.config.ts`, so the
wrapper lives outside the repo.

`e2e/loading-hang.test.ts` is new. A guest answers one card, the test waits
for the debounced JSON `POST /api/events` to leave the page, and calls
`page.goto` for `/` or `/session` at once. There is no `page.route` on
`/api/events`, so the POST reaches the Worker.

### How an overlap is proven

The plan's rule is: the POST finished or failed after the navigation started.
Taken literally, neither browser can meet it.

- WebKit cancels the POST as the navigation begins, about 3 ms after it left,
  and reports the cancel just before it reports the navigation's request. The
  POST never ends "after" that request. A run counts as proven when the POST
  failed with `cancelled` after the test called `page.goto`.
- Chromium lets the POST run until the new document commits and then drops it
  with no finished and no failed event. Its answer may arrive in between. A
  run counts as proven when the answer came after the navigation's request, or
  when the POST was never answered at all. The trace cross-checks the second
  case: its network list shows the POST as dropped at `GET /`.

A run without the proof counts as unproven, not as clean.

`e2e/offline.test.ts` has no overlap the page can see on Chromium. The test
waits for the outbox to empty before it navigates, and Chromium sends the
pagehide keepalive from outside the page. The trace shows 0 of 100. On WebKit
the trace shows the cancel in 93 of 100 runs.

### Counts, before

| project          | test                         | runs | proven | passed | overlap in trace |
| ---------------- | ---------------------------- | ---- | ------ | ------ | ---------------- |
| chromium-pixel-7 | offline: three answers       | 100  | n/a    | 100    | 0                |
| webkit-iphone-15 | offline: three answers       | 100  | n/a    | 99     | 93               |
| chromium-pixel-7 | home loads after navigation  | 100  | 100    | 100    | 100              |
| chromium-pixel-7 | session loads after the same | 100  | 100    | 100    | 100              |
| webkit-iphone-15 | home loads after navigation  | 100  | 100    | 99     | 99               |
| webkit-iphone-15 | session loads after the same | 100  | 99     | 100    | 99               |

Chromium, home: 29 POSTs dropped at `GET /`, 71 answered after `GET /` began.
Chromium, session: 80 answered after `GET /session` began, 20 dropped.
"proven" is n/a for the offline test, which does not record it.

These runs were made on main at 2ebdccd.

Two runs failed, both on WebKit. They are different failures.

## Step 2: the hang

`loading-hang`, home, WebKit, repeat 10. The page stayed on
`status "Loading"` for the test's 20 s. Trace:
`before-loading-hang-home-webkit-repeat10-trace.zip`.

The trace's network list, last four entries:

```
10:38:09.961 POST /api/events            -1      3ms  cancelled  application/json
10:38:09.965 GET  /                     304     26ms
10:38:09.993 POST /api/events           200     23ms             text/plain (the pagehide keepalive)
10:38:10.020 GET  /api/auth/get-session  -1                       no response, no failure
```

The trace alone does not prove that the last request left the browser. Its
raw entry has only the headers WebKit knows before sending: no `Cookie`, no
`Host`, no server address, every timing -1. The cancelled POST looks the
same. An answered request has all of them.

The preview's log for the same seconds (`before-loading-hang-server.log`,
lines 1193 to 1208, static files left out):

```
[wrangler:info] POST /api/events 200 OK (24ms)        the POST WebKit cancelled
[wrangler:info] GET / 304 Not Modified (25ms)
[wrangler:info] POST /api/events 200 OK (22ms)        the keepalive
[wrangler:info] GET / 200 OK (47ms)                   the next test, 23 s later
```

No `get-session` line. All 99 other WebKit home runs have one at that place.

What settles it is workerd's own record. `wrangler dev` keeps every request
as a span in a local store, written when the Worker starts on the request and
closed when it ends. Rows for the same seconds (`step2-observability.txt`,
section 2):

```
POST /api/events            start 10:38:09.964  1029 ms  ok  200   + connect span 1027 ms
GET  /                      start 10:38:09.968    23 ms  ok  304
POST /api/events            start 10:38:09.995  1027 ms  ok  200   + connect span 1025 ms
GET  /api/auth/get-session  start 10:38:10.022  no end, no outcome, no log line
GET  /                      start 10:38:33.444    41 ms  ok  200   (next test)
```

The Worker `veidi` started on the request 2 ms after the browser sent it. The
span was still open when the preview was stopped at 10:58:43, 20 minutes
later.

**Verdict: sent and never answered. The hang is on the server, inside the
Worker.** It is not the client, and it is not wrangler's proxy in front of
the Worker.

About the other spans: a normal database request lasts about 1020 ms. The
answer takes about 20 ms, then `ctx.waitUntil` holds the request until the
pool closes its idle connection after `IDLE_MS`. Each has exactly one
`connect` span, the Postgres socket. Step 1 has 8,646 such requests. The
store's other 23 open spans are the requests in flight when a preview was
stopped at the end of a run.

## Step 2: the 500 pair

`offline.test.ts`, WebKit, repeat 86. After `page.goto("/")` the page showed
the first-visit screen "Tere!" to a guest who was signed in, and the test
timed out. Trace: `before-offline-webkit-repeat86-trace.zip`.

```
10:24:44.706 GET  /                     304     36ms
10:24:44.743 POST /api/events           500     22ms  text/plain (keepalive)
10:24:44.784 GET  /api/auth/get-session 500     12ms
```

Both 500 bodies are empty. The preview's log (`before-offline-server.log`,
lines 8076 and 8083) has the two request lines and no error text:

```
[wrangler:info] POST /api/events 500 Internal Server Error (21ms)
[wrangler:info] GET /api/auth/get-session 500 Internal Server Error (10ms)
```

The errors are in the local store (`step2-observability.txt`, sections 4 and
5). Each request opened its own connection, and its first query failed:

```
10:24:44.755 ERROR [Better Auth]: INTERNAL_SERVER_ERROR  Failed query: select ... from "session" where "session"."token" = $1
10:24:44.794 Failed query: select ... from "rate_limit" where "rate_limit"."key" = $1 limit $2
connect span 10:24:44.749, 14 ms        connect span 10:24:44.790, 5 ms
```

Postgres says why (`step2-postgres-10-24.log`, from
`docker logs veidi-postgres-1`). Two of its lines from those milliseconds:

```
2026-10-01 10:24:44.741 UTC [401200] FATAL:  sorry, too many clients already
2026-10-01 10:24:44.798 UTC [401203] FATAL:  sorry, too many clients already
```

The container is one for all worktrees, with one `max_connections` of 100.
It refused 147 connections between 10:24:43 and 10:25:53, 25 of them in
10:24:44 and 10:24:45. Those are the only refusals in eight hours. The log
does not name the database, so which of the 25 lines are ours is not shown.
The plan lead reports that plan 28's security audit ran a burst test in
those seconds. Our two requests were refused with the rest.

**This is cross-worktree interference on the shared container. It is not a
hang and not the cause of the hang.** It counts as a failed run, not as a
hang.

It does show two things about the app that hold in production too:

- A refused connection gives an empty 500, and the preview's terminal prints
  nothing. Plan 28's audit has the same finding (its R10).
- `Learner` reads only `data` and `isPending` from `useSession`. A failed
  `get-session` leaves `data` empty, so a signed-in guest sees the first-visit
  screen. What the page should show instead is a product question. It was
  decided afterwards, see "Fix".

### The 42 "Network connection lost" errors

The offline log has 42 of these, thrown in `convertFrom` in
`.open-next/middleware/handler.mjs`. That line reads the request body. They
are the keepalive POST of the offline reload: WebKit holds it back while
offline, releases it together with the next `GET /`, and cuts it before the
body arrives. The store has them as 42 `POST /api/events` spans with status
500, 0 to 14 ms, and no `connect` span. No database connection is opened and
no page waits for the answer. They are not related to the hang or to the pair.

## One cause or two

Two. The pair is a refused connection, proven by the Postgres log. Around
the hang the Postgres log has no line at all, from 10:35:46 to 10:40:07. The
hang is not connection exhaustion.

## Cause of the hang

### Shown

- The Worker received the request and did not finish it in 20 minutes. It
  logged nothing and threw nothing.
- The cancelled POST is not what hangs. WebKit cancelled it 3 ms after
  sending. The Worker was not told, ran it to the end and answered 200. The
  same holds for every cancelled POST in step 1. Local workerd does not stop a
  request when its client leaves.
- The hung request was not inside a Postgres statement. The next test's
  `truncate` of every table ran at 10:38:33 without waiting, so nothing held a
  lock on those tables.
- The hang's timing is ordinary. Cancelled POST to `GET /` 4 ms, `GET /` to
  keepalive 27 ms, keepalive to `get-session` 27 ms. The medians over the 99
  WebKit home runs are 5, 31 and 32 ms.
- What workerd does with a waiting request, tested with a scratch Worker on
  the same workerd (`step2-workerd-wait-classes.txt`):

  | the request waits on                         | what happens                                       |
  | -------------------------------------------- | -------------------------------------------------- |
  | nothing (a promise nobody resolves)          | cancelled within ms, 500, an error line in the log |
  | a socket another request opened              | throws at once, 500, an error line in the log      |
  | its own socket to Postgres that stays silent | waits, no log line, also after the client has gone |

  Only the third row matches the hang: silent, no line, no end. In the test
  the wait ended after 60 s, because the socket had sent no startup packet and
  Postgres closes such a connection (`authentication_timeout`).

- Nothing on the path has a time limit. The pool in `client.ts` sets no
  `connectionTimeoutMillis` and no query timeout. Postgres has
  `statement_timeout` and `idle_session_timeout` at 0. The browser's
  `get-session` fetch has no timeout, and `Learner` shows the skeleton for as
  long as `isPending` is true. A request that stalls stays stalled, and the
  page with it.

### Inferred

The store does not say whether the hung request had opened a Postgres socket.
Its trace has one row, the open request span, and no `connect` span and no
log row. That is what a request with an open socket looks like: a `connect`
row is written when the socket closes, not when it opens. A direct test shows
it (`step2-observability.txt`, section 8). Twelve seconds into a request that
held an open socket, its trace had the open request row only. The `connect`
row appeared when the socket closed. In step 1, 8,612 of 8,646 `connect` rows
were written in the second their socket closed, and none of the 23 requests
open at a shutdown has one. A request that never opened a socket leaves the
same single row. So two readings stay open.

1. It waited on its Postgres socket. The connection was up and then went
   quiet: a reply that never reached the Worker, or a query that never reached
   Postgres. A connection that had not sent its startup packet would have been
   closed after 60 s and logged as a 500, and that did not happen.
2. It stalled before any socket: in OpenNext or Next before the route, in
   Better Auth before its first query, or in `pg` before it connects. Main's
   code logs nothing there.

The table above speaks for the first. A request that waits on nothing is
cancelled within milliseconds with a 500, so the second reading needs some
other pending I/O or timer of the request's own, and none is known on that
path. That is an argument, not a row. Neither reading is shown.

For the first reading, where the bytes went missing is not known. The
candidates are workerd's socket, the `pg` driver's Cloudflare socket
(`pg-cloudflare` 1.4.0), and Docker's port forward on macOS. None is shown.

On a refused or slow connect, the lead's question: a refused connect does not
hang, it is the 500 above within 20 ms. A connect that Postgres accepts and
that then stalls before the startup packet ends after 60 s. A connection that
goes quiet after that has no limit anywhere, so yes, the missing timeouts in
`client.ts` are a second way to the same skeleton, whatever makes the
connection go quiet.

### Ruled out

- The client never sending the request. The Worker's span starts 2 ms after
  the browser's send.
- wrangler's proxy. The request reached the Worker `veidi`.
- A query on the module-level `shared` pool, or on another request's pool.
  With temporary logging in `client.ts` (reverted), 9,425 request pools in 800
  WebKit runs each logged under exactly one request, no request used two
  pools, and the Worker never touched `shared`. The scratch Worker also shows
  that touching another request's socket fails at once with a 500. It does not
  hang.
- A request cancelled by the navigation while it holds a connection. The
  cancel does not reach the Worker, and the next request has its own pool.
- A Postgres lock, and the connection limit.
- The machine sleeping. macOS logged no sleep between 10:00 and 13:59 local
  time (the hang was at 13:38 local).

### Tried, without a second hang

| run                                                         | database requests | hangs |
| ----------------------------------------------------------- | ----------------- | ----- |
| step 1: both tests, both projects, 100 repeats              | 8,646             | 1     |
| 5,000 rounds without a browser, the hang's four requests    | 15,000            | 0     |
| `loading-hang` on WebKit, 400 repeats, with the logging     | 9,425             | 0     |
| about 1,970 rounds without a browser, every database route  | 9,861             | 0     |

A round without a browser is a Node script that sends what the page sent: the
JSON POST aborted after 3 ms, `GET /`, the keepalive POST, then
`get-session`. The last run adds `GET /api/events` and `GET /api/settings`.
The WebKit run had 799 proven overlaps in 800 runs.

A watcher polled the store for an open span during the last two runs, ready
to read `pg_stat_activity` and the Worker's sockets. It never fired. The last
run went on for 6,110 more requests while the laptop's lid was closed and
macOS slept every few seconds. Requests then took up to 17 s, one got a 500
from the proxy, and still none stayed open.

One hang in about 43,000 database requests. With that rate the first cause
cannot be pinned by repeating. The plan's rule for this case applies: stop
after the report, no speculative fix, escalate with the options.

Not known either: whether the hang exists in production. Local workerd keeps
a request whose client has left, and the database is a Docker container
behind a port forward. Production has neither.

## Fix

The plan stopped here first, with the question in the main checkout's
`docs/plans/blocked.md`. Bjarne decided both entries on 2026-10-01:

- "30 loading-hang · 2026-10-01 15:50": option B of the four put to him. The
  page gives up on a session check that has not answered after 8 seconds and
  asks again, silently, with the skeleton still showing. It retries without
  limit while the page is open, and the gap between tries grows to at most 30
  seconds. No time limit on the pool in `client.ts`, since plan 19's
  production driver may replace the pool.
- "30 loading-hang failed get-session · 2026-10-01 15:50": a failed session
  check keeps the skeleton and is asked again the same way. It never shows
  the signed-out screen.

### What the page does now

The change is in `src/app/_learner/learner.tsx`, in `useSessionCheck`. It
covers every route that renders `Learner`: home, `/session` and `/progress`.

- While there is no session and no answer, the page asks again. The wait is
  one backoff, 2 s doubling up to 30 s, with a floor of 8 s for a check that
  is still unanswered. Unanswered, the tries are 8, 8, 8, 16, 30, 30 s apart.
  After a failure (a 5xx or a network error) the next try comes 2, 4, 8, 16,
  30, 30 s later.
- The skeleton stays up the whole time. There is no new text.
- An answer ends it. "Nobody is signed in" shows the signed-out screen as
  before and is not asked again. A 401 counts as that answer too, as it did
  before.
- Only a page without a session asks again. A learner who is already on the
  screen is never taken off it by a later check that fails or hangs: Better
  Auth keeps the known session then, and the page sets no timer.

### What it rests on

Read in Better Auth 1.7.6, `node_modules/better-auth/dist/client/`:

- `refetch()` is not deduplicated. It aborts the request in flight and starts
  a new one (`session-atom.mjs`, `fetchSession`).
- The late answer of an aborted request is dropped: the code checks
  `signal.aborted` after the wait and writes nothing.
- A failed check keeps the session data it had. Only a 401 clears it. A check
  is pending only while there is no session data.
- A fetch timeout set on the auth client would not reach `get-session`:
  better-fetch ignores `timeout` when a `signal` is passed, and the session
  check always passes one. It would have hit sign-in and the code flow
  instead.

Better Auth also asks again by itself when the tab is shown again or the
browser comes back online. That restarts the request and not the page's
wait, so the page's next try can cut a request younger than 8 s. The next
gap is longer, so it was left as it is.

### What it does not do

- The stalled request stays open in the Worker. The browser's abort does not
  reach local workerd (see "Shown"), and nothing on the server gives up.
- The first cause on the server is still not pinned. Both readings under
  "Inferred" stay open.
- No pool time limit, by the decision above.
- `/settings` and `/save` read the session themselves, not through `Learner`.
  They are outside this plan's files and behave as before.

### Tests

`src/app/_learner/learner.session-check.test.tsx` runs `Learner` over Better
Auth's real session store with a fake `fetch` under it, so the abort and the
dropped late answer are the library's own. Eight tests. Five fail on main's
code: the re-ask at 8 s, the schedule for an unanswered check, the skeleton
on a 500, the skeleton on a network error, and the schedule after failures.
Three pass on main and guard what must not change: "nobody" shows the
signed-out screen with no second request, a 401 does the same, and a learner
on the screen stays there through a failed and a hanging later check.

One change did go in: the comment in `client.ts` on why one connection per
request is enough named only the guest merge. It now names the four
transactions (blocked.md, "28 security-audit small-fixes-outside-the-plan",
item 7).

## After

The same two commands with the fix, 100 repeats, both projects, on main at
38025ca plus this branch.

| project          | test                         | runs | proven | passed | overlap in trace |
| ---------------- | ---------------------------- | ---- | ------ | ------ | ---------------- |
| chromium-pixel-7 | offline: three answers       | 100  | n/a    | 100    | 0                |
| webkit-iphone-15 | offline: three answers       | 100  | n/a    | 100    | 95               |
| chromium-pixel-7 | home loads after navigation  | 100  | 100    | 100    | 100              |
| chromium-pixel-7 | session loads after the same | 100  | 100    | 100    | 100              |
| webkit-iphone-15 | home loads after navigation  | 100  | 99     | 100    | 99               |
| webkit-iphone-15 | session loads after the same | 100  | 100    | 100    | 100              |

Before: 600 runs, 598 passed, one hang, one run lost to the full Postgres
container. After: 600 runs, 600 passed, no hang. Proven overlaps per project
in the new test: 199 of 200 on WebKit and 200 of 200 on Chromium, before and
after.

What this does and does not show. The fix breaks nothing in these flows. It
does not show the retry at work: the local store has no request left open
during the after runs except the four in flight when the preview stopped, so
no session check stalled and the page never had to ask twice. At one hang in
about 43,000 requests that is the expected result of 600 runs. That the page
recovers from a stalled or failed check is shown by the tests in
`learner.session-check.test.tsx`, not by these runs. Postgres refused no
connection during the after runs.
