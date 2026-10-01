# 34 client-cleanup

Wave 7 · depends on 28 · lane `client` · branch `pr/34-client-cleanup` · coder `sonnet`

## Goal

Log out and "delete my account" leave the learner's data in the browser:
the IndexedDB outbox `veidi-queue-<userId>` (answers not yet sent) and the
device settings in localStorage (`veidi.device-settings.v1`). On a shared
device the next person can read them with the browser's developer tools
(security audit R18, `docs/audits/2026-10-01-security.md`). Decided by
Bjarne on 2026-10-01 (blocked.md "28 security-audit
small-fixes-outside-the-plan", item 3): clear both on log out and on
delete. Bjarne then allowed 34 to run in parallel with 30 (blocked.md
"orchestrator day run parallel leads"), so this plan touches none of plan
30's files.

Unsent answers on log out (blocked.md "34 client-cleanup unsent answers",
decided C): log out first tries to send the outbox within a bounded time.
If anything is still unsent, or the outbox can't be read (and the server
answers), a dialog says
so: "Log out anyway" signs out and clears the outbox and the device
settings, "Stay" changes nothing. No answer is lost without the learner
choosing it, and nothing is left on the device at the time of the log
out. These residual cases of R18 stay open and the PR body names each
of them (blocked.md "34 client-cleanup R18 residuals" accepts the
residual cases named here for the beta): a log
out that can't reach the server (see below) leaves everything until the
device is online; any second tab of the same user that stays open after
the log out (a tab on code from before this PR keeps its connection and
its own cached queue; a tab on this PR's code closes its queue when the
delete asks, step 1, but its next `record()` calls `queueFor(userId)`
again (`src/client/use-progress.ts:208`), re-creates the database and
writes rows that then get a 401 and stay in `veidi-queue-<userId>`
until that user signs in on the device again or the follow-up sweep
runs (a reload doesn't remove them: the tab is signed out), and its
`update` in `src/client/use-device-settings.ts:32-33` writes the whole
settings object back on any toggle; an answer recorded in such a tab
while the log out is in flight, after this tab's re-read, is deleted by
`emptyQueue` and its post then gets a 401, so it is lost); a session
that ends without a log out (expiry, a removed session row, or a
sign-out request aborted at its 10 s limit that the server completed
anyway, step 2)
leaves the outbox and the settings, because no log out runs, and a
stale tab still showing `u1` while the cookie now holds `u2` ends
`u2`'s session on Log out but clears only `veidi-queue-u1` (Delete is
guarded against this, step 3: it never deletes `u2`'s account from a
`u1` tab); a tab on
code from before this PR, still open across the deploy, blocks the
database delete (step 1), and until that tab closes or reloads a
sign-in as the same user in another tab waits on loading, because
every later open of that database name queues behind the blocked
delete; and rows left behind when `emptyQueue` fails or hits its 2 s
limit and the database delete also fails (an unopenable database,
quota): the page reloads with those rows still on the device (steps 2
and 3). The PR body asks the orchestrator to record the follow-up in
`docs/plans/blocked.md` (a sweep of other users' `veidi-queue-*`
databases and the settings key on sign-in or first visit), and R18 stays
marked partly open in `docs/audits/2026-10-01-security.md` until it
lands (not 34's file; the orchestrator notes it). One more known limit
is not an R18 residual: the stale-tab delete guard (step 3) is a client
check followed by a separate request, so a cookie that changes between
the two (one round trip) is not covered. The server check that closes
it is not plan 34's; it is recorded in `docs/plans/blocked.md` as a
follow-up before the public launch.

Sign out comes first. Only the server can end the session, so a log out
that can't reach it (offline, or the server answers with an error) clears
nothing, doesn't reload, and tells the learner log out needs a connection.
Clearing first would drop the answers and leave the device signed in. The
learner is never shown a log out that didn't happen. Offline log out
(blocked.md "34 client-cleanup offline log out", decided A): when the
outbox send fails because the server can't be reached (the request
throws or hits the limit without an answer), log out shows the "needs a
connection" message straight away, with no dialog, and clears nothing.
The dialog appears only when the server answers but answers stay unsent
(for example a 503). Nothing is lost and nothing is half done.

## Owns

- `src/client/local-data.ts` (new): `clearLocalData(userId)` and
  `prepareLogOut(userId)` (below), and its test
  `src/client/local-data.test.ts` (new).
- `src/client/queue.ts`: a rejection handler on the `dbPromise` in
  `EventQueue.close()` (so closing a queue whose open failed is no
  unhandled rejection); in `openQueue`, a `blocking` handler (idb's
  `versionchange`) that closes the connection and removes that queue
  from `perUser` when it is the cached entry, so another tab's delete is
  never blocked by this tab and the next `queueFor` opens afresh
  (`record()` calls `queueFor(userId)` afresh each time,
  `use-progress.ts:208`, so a new answer goes to the reopened queue; what
  rejects is the live engine's captured queue, `use-progress.ts:163,169`:
  `unsent()` swallows the `pending()` failure, while `ack()` after a 2xx
  post throws into `run()`'s catch, `sync.ts:286-289`, which
  sets "retrying" with pending 0 (the ids left the snapshot before
  `ack()` threw, `sync.ts:253-257`) and schedules the retry; the retry
  2 s later finds nothing unsent and sets "idle". A test in
  `src/client/queue.test.ts` (step 1's list) expects
  "retrying" with pending 0, then "idle" after the 2 s retry. The
  `versionchange` comes only from `deleteDatabase`, which removes that
  row with the old database, so the re-created one is empty; the answer
  was already sent (the 2xx), so no answer is lost, and the PR body names this with the second-tab residual); and two new exports, `forgetQueue(userId)`
  (closes the cached queue in `perUser` and removes it from the map) and
  `emptyQueue(userId)` (deletes every row of that user's outbox in one
  transaction). Nothing else in the file changes; the tests in
  `src/client/queue.test.ts`.
- `src/components/save-progress/log-out-dialog.tsx` (new, built like
  the existing delete-account dialog) and
  `src/components/save-progress/log-out-dialog.test.tsx` (new).
- `src/components/save-progress/copy.ts`: one new export
  `LOG_OUT_COPY` only (the dialog's title, the body with the count, the
  body without a count for an unreadable outbox or unsent events that
  aren't answers, the two buttons, and the
  "log out needs a connection" message). The wording is Bjarne's,
  approved in blocked.md "orchestrator night run approvals", item 2,
  and used word for word.
- `src/app/settings/settings-entry.tsx` (the `onLogOut` handler, the log
  out dialog's state, the "needs a connection" message, and
  `data.user.id` passed to `useDeleteAccount` only)
  and `src/app/settings/settings-entry.test.tsx`.
- `src/components/save-progress/use-delete-account.ts` (a `userId`
  argument, its own `DELETE /api/account` request with a three-way
  result, and the `onConfirm` path only: the success path and the
  lost-response check; auth-actions.ts is plan 32's file, so its
  deleteAccount stays unchanged) and
  `src/components/save-progress/use-delete-account.test.tsx`.
- `e2e/client-cleanup.test.ts` (new, step 4).
- Screenshots for the design lens in
  `.claude/review-assets/34-client-cleanup/` (main checkout).
## Off limits

- Plan 30's files (`src/server/db/client.ts`,
  `src/client/auth-client.ts`, `src/client/sync.ts`,
  `src/client/use-progress.ts`, `src/app/_learner/learner.tsx`,
  `src/app/session/session-entry.tsx`): 34 imports `createSync` from
  `sync.ts` and never edits it. Also off limits: `package.json`, the
  lockfile, `.gitignore`, `src/instrumentation-client.ts` (31),
  `src/server/auth/**`, `src/app/invite/**`, `scripts/content/validate.ts`,
  the admin lint rule (32), `src/app/privacy/**` (33), `content/**`,
  `public/audio/**`, `src/generated/**`, `scripts/content/check.ts` (C9),
  `src/server/env.ts` (35), `src/contracts/**`, every other `e2e/` file.
  A change needed anywhere else is an `/escalate`.

## Read first

- `src/client/queue.ts` (`openQueue`, `queueFor`, the `perUser` map),
  `src/client/sync.ts` (`createSync`, `flush`, `stop`, which aborts an
  in-flight request; read only), `src/client/device-settings.ts`
  (`DEVICE_SETTINGS_KEY`), `src/client/use-device-settings.ts` (the
  module-level `current`, which a soft navigation keeps).
- `src/components/save-progress/auth-actions.ts` (`flushGuestOutbox`, the
  one-shot flush pattern) and `auth-actions.test.ts:168-185` (how an
  unreadable queue is tested).
- `src/components/save-progress/delete-account-dialog.tsx` and its test
  (the dialog pattern to copy).
- `src/app/settings/settings-entry.tsx` (`onLogOut`),
  `src/components/save-progress/use-delete-account.ts` and
  `use-delete-account.test.tsx:14` (how `location` is stubbed).
- `docs/audits/2026-10-01-security.md` R18; `docs/decisions.md` L4
  ("delete my account" is immediate), L6 (only strictly necessary
  storage), P14 (American English).

## Steps

1. `forgetQueue`, `emptyQueue` and `clearLocalData`. `clearLocalData(userId)`
   first removes `DEVICE_SETTINGS_KEY` (on its own, so a hung outbox
   never leaves the settings behind), then empties the outbox rows with
   `emptyQueue` (a transaction is not blocked by another tab's open
   connection), raced against a 2 s limit (on the limit it reports
   `rowsCleared: false` and goes on). `emptyQueue` opens its own
   connection and closes it when done (a database or `outbox` store
   that doesn't exist yet counts as emptied: `rowsCleared: true`; the
   open never creates anything: when the upgrade runs with `oldVersion`
   0 it aborts the upgrade transaction and treats the resulting
   `AbortError` as emptied only when its own upgrade callback called
   `abort()` (idb wraps that transaction and its `done` promise rejects
   on the abort, so the callback attaches `transaction.done.catch(() =>
   {})` before it calls `abort()`, and the abort is never an unhandled
   rejection; a local flag; any other `AbortError`, a quota failure during
   an upgrade say, is `rowsCleared: false`), so no version 1 database without an `outbox`
   store is left for `openQueue`'s upgrade to skip), never through `queueFor`'s
   cached entry (a failed open there stays cached as a rejected promise
   and would also hold the database open against the delete). Then it calls `forgetQueue`,
   then asks `indexedDB.deleteDatabase` best effort (also when
   `emptyQueue` failed; the request is fired and never awaited, because
   `forgetQueue`'s close runs later and a tab on older code can block the
   delete for good; tabs on this code close on `versionchange`, above). A delete blocked by
   such a tab also holds every later open of that name until the tab
   closes or reloads: the old-tab residual in the Goal, possible only
   while a tab from before this PR is open. The rows are gone before it resolves, whether
   or not another tab blocks the database delete. It always settles,
   within about 2 s, and never throws; a
   throwing localStorage (private mode) or an unopenable database is
   caught and reported in its result (`{ rowsCleared, settingsCleared,
   deleted, deleteDone }`, where `deleted` is a `Promise<"success" | "error" |
   "blocked">` that resolves with the event the `deleteDatabase` request
   fires first (`"error"` also when the call throws synchronously), and
   `deleteDone` a `Promise<"success" | "error">` that resolves only on the
   request's `success` or `error` (a `blocked` event doesn't settle it, so
   a delete that is blocked first and succeeds later still counts); both
   never reject, and `clearLocalData` itself never awaits either):
   `rowsCleared` is true only when `emptyQueue` resolved in time, `settingsCleared`
   only when the key's removal didn't throw. One failing half never stops
   the other → verify: tests in `local-data.test.ts` with
   `fake-indexeddb/auto`:
   - after enqueueing two events and writing settings, `clearLocalData`
     leaves 0 rows in `veidi-queue-<userId>` and
     `localStorage.getItem(DEVICE_SETTINGS_KEY)` null;
   - another user's queue database keeps its rows;
   - with a raw second connection to the same database held open (a tab
     on older code, no `versionchange` handler), the call resolves, that
     second connection reads 0 rows, and `await result.deleted` is `"blocked"`; `result.deleteDone` is still
     unsettled while that connection is open and resolves `"success"`
     once it is closed; after the close, `queueFor(userId).enqueue(event)` then `pending()` returns
     that one event within 1 s (the wait ends when the old tab goes);
   - with a second tab's queue (`openQueue("veidi-queue-<userId>")`, as
     this code opens it in another tab) holding the database, after
     `clearLocalData` `await result.deleted` is `"success"`, that
     queue's `enqueue` rejects (closed), and
     `queueFor(userId).enqueue(event)` then `pending()` returns that one
     event within 1 s (a later sign-in on this device is never stuck
     behind a blocked delete);
   - `indexedDB.deleteDatabase` stubbed to throw synchronously →
     `clearLocalData` resolves and `await result.deleted` and `await
     result.deleteDone` are both `"error"`; stubbed to return a request that
     fires `error` → `"error"` for both as well;
   - a database opened raw at version 1 with no `outbox` store →
     `rowsCleared: true`; an `AbortError` from the open that the upgrade
     callback didn't cause (stub `indexedDB.open` to return a request that
     fires `error` with a `DOMException` named `AbortError` and never fires
     `upgradeneeded`, as the open-rejects case below does, so the local
     flag stays unset) → `rowsCleared: false` (red against code that
     treats any `AbortError` as emptied);
   - a throwing localStorage doesn't reject, reports
     `settingsCleared: false`, and the rows are still emptied;
   - a database whose open rejects (stub `indexedDB.open` to fire
     `error`) doesn't reject, reports `rowsCleared: false`, the settings
     key is still removed and `deleteDatabase` is still asked;
   - an `emptyQueue` that never settles (stubbed) → `clearLocalData` is
     still unresolved at 1.9 s and resolves by 2.5 s with `rowsCleared:
     false`, the settings key already removed and `deleteDatabase` still
     asked; an `emptyQueue` resolving at 1.9 s → `rowsCleared: true` (the
     2 s limit tested from both sides; fake timers as in step 2);
   - after `clearLocalData` in the no-database case and in the two-rows
     case, `queueFor(userId).enqueue(event)` then `pending()` returns
     that one event (the queue works again after a clear);
   - a user with no queue database at all → `rowsCleared: true`, and
     after `emptyQueue` alone (no `deleteDatabase`) `indexedDB.databases()`
     doesn't list `veidi-queue-<userId>` (nothing was created); both
     this case and the no-database case above assert that no unhandled
     rejection fired (an `unhandledRejection` listener on `process`
     that collected nothing after a `setImmediate` tick; red against an
     upgrade callback that aborts without `transaction.done.catch`);
   - two rows seeded through a raw connection (closed again), then
     `indexedDB.open` stubbed to fire `error` and `prepareLogOut` run
     (so `queueFor` caches the rejected queue), then `indexedDB.open`
     restored and `clearLocalData` → `rowsCleared: true`, a raw
     connection reads 0 rows, and no unhandled rejection is reported
     (vitest fails the run on one; red against an `emptyQueue` that goes
     through `queueFor`'s cached rejected entry);
   - with no second connection, after `clearLocalData`
     `indexedDB.databases()` no longer lists `veidi-queue-<userId>`,
     written as a poll (`vi.waitFor`, real timers), since the delete is
     never awaited and `forgetQueue`'s close runs a tick later.
   `local-data.test.ts` starts with `// @vitest-environment jsdom` (the
   `unit` project runs in node, without `localStorage`), as
   `src/client/device-settings.test.ts:1` does. The tests enqueue through
   `queueFor(userId)`, so the cached connection that `forgetQueue` closes
   is the one that would block the delete.
   The file mocks `src/client/queue.ts` only in part (`vi.mock` with
   `importActual`, `queueFor` and `emptyQueue` wrapped in `vi.fn`), so the
   real-row cases run against the real queue and only the failure cases
   swap in a broken one.
   Each test uses a fresh user id (the `perUser` cache and
   fake-indexeddb state carry across tests in a file).
   `queue.test.ts`: after `forgetQueue`, `queueFor` returns a new
   object; `emptyQueue` leaves `pending()` empty; a `deleteDatabase` of a
   name `queueFor` holds open fires `success` (not `blocked`), and the next
   `queueFor` returns a new object that enqueues and reads back; and the
   live engine after a `versionchange` close: a
   `createSync({ queue: queueFor(userId), userId, fetch })` with one
   event queued, after `start()` (only a started engine schedules the
   retry) and `flush()`, whose `fetch` stub awaits the `success` of
   `indexedDB.deleteDatabase("veidi-queue-<userId>")` and then answers
   2xx (so the queue is closed before `ack()` runs) → the engine's
   `status()` reads state "retrying" with pending 0, and after the 2 s
   retry state "idle" (the engine's `console.warn` is spied and
   expected; fake timers with `toFake: ["setTimeout",
   "clearTimeout", "setInterval", "clearInterval"]` as
   `src/client/sync.test.ts:46`; the test asserts the two statuses only,
   never line numbers or internals of `sync.ts`, and if `sync.ts` on
   main no longer ends this way the lead `/escalate`s, never edits
   `sync.ts`). Each test fails on main
   (the functions don't exist, or with the delete-only approach the
   held-connection test still reads 2 rows), shown red, then green.
2. Log out sends first, then asks. `prepareLogOut(userId)` runs a
   one-shot engine (`createSync({ queue: queueFor(userId), userId })`,
   `flush`, as `flushGuestOutbox` does) raced against a 5 s limit; on the
   limit it calls `stop()`, which aborts the request, and counts it as not
   sent. Only the flush races the 5 s limit. Then it re-reads
   `queue.pending()` with its own 0.5 s limit (a read that never settles
   counts as unreadable). With the 2 s reachability probe below,
   `prepareLogOut` settles within 7.5 s in every case (5 s flush, 0.5 s
   re-read, 2 s probe; the probe runs only on the two ways to `"unreachable"`). The outbox holds every
   event kind (`src/contracts/events.ts`: answers, but also time, lesson,
   sound and dialogue events), and the decision speaks of answers, so it
   returns `{ unsent: { total: number, answers: number } | "unknown" |
   "unreachable" }`: `total` is every pending row, `answers` the rows
   with `kind === "answer"`; `"unknown"` when `queueFor` or `pending()`
   throws, rejects or hits the limit and the server answers the probe
   below (never read as empty; the handler
   checks `total === 0`, never a truthiness test). `"unreachable"`
   (blocked.md "34 client-cleanup offline log out", decided A): `sync.ts`
   is off limits and `flush()` resolves the same way whether the server
   answered or not, so `prepareLogOut` passes a wrapping `fetch` through
   `SyncOptions.fetch` that records, per call, whether it got a response
   or rejected (a network error, or the abort from `stop()` at the 5 s
   limit). A fetch was attempted only when the wrapper was called at least once.
   The first way to `"unreachable"` is when, after the re-read, `total` is not
   0 (or the re-read is `"unknown"`), a fetch was attempted, and either
   the last fetch call rejected or the 5 s limit was hit while a wrapped
   call was started and still unanswered (the limit flag is set in the
   timeout branch, not by `stop()`, and `stop()` is called only on the 5 s
   limit, not after every flush as `flushGuestOutbox` does; a fetch stub
   that ignores the abort still counts). An unreadable outbox with no
   fetch started (the re-read is `"unknown"` and the wrapper was never
   called: `queueFor` throws, or the open or `pending()` rejects or
   hangs) is the second way to `"unreachable"`: nothing was sent, so
   nothing yet says whether the server can be reached, and offline the
   dialog's "Log out anyway" could only end in the "needs a connection"
   message, which decision A rules out. On either way, before returning
   `"unreachable"`, `prepareLogOut` asks
   `authClient.getSession()` once, raced against 2 s: if the server
   answers at all (any resolved result, also `{ error }`), the server is
   reachable (only `/api/events` failed, a content blocker say, or only
   the outbox is unreadable), so
   the result is the re-read's (the counts, or `"unknown"`) and the
   dialog opens; a
   rejection or no answer within 2 s gives `"unreachable"`. A fetch that
   got any response, even a 503, never makes it `"unreachable"` and never
   asks `getSession`; counts read with no fetch started (the first read
   was empty and the re-read found rows) are returned as they are, with
   no probe. With nothing pending no fetch runs, so the result is
   `total` 0 and the sign-out itself finds out whether the server can
   be reached. Logging out is one function, `logOutAndClear(userId)`
   in Settings: `authClient.signOut({ fetchOptions: { signal } })` with an
   `AbortController` whose `abort()` runs at the 10 s limit, so a hung
   sign-out request is cancelled, never left running. The sign-out
   counts as done only when it resolves with `error` null and
   `data.success === true` (Better Auth's sign-out body); a 200 that
   isn't Better Auth's, a captive portal's page say, must not wipe the
   outbox while the session lives. Everything else, a rejection
   (the abort included), a resolved
   `{ error }` (Better Auth resolves non-2xx answers, as `run()` in
   `auth-actions.ts:29-39` handles), a resolved result without
   `data.success === true`, or no answer within 10 s, is not yet
   read as "not signed out": the server may have ended the session and
   lost the response. Then `authClient.getSession()` is asked once,
   raced against 5 s. Signed out after all means it resolved with
   `error` null and either `data` null or `data.user.id` a non-empty
   string different from `userId` (a session for another user in the same
   cookie jar means this user is signed out); then go on as below. Any
   other non-null `data` (not session-shaped, for example a captive
   portal's 200 page) is not signed out. Anything else is not signed out: a
   session for this user, a resolved `{ error }` (Better Auth resolves a
   500 as `{ data: null, error }`, which is never read as "no
   session"), a rejection or no answer within 5 s. Then nothing is
   cleared, no reload, the "needs a connection" message shows and the
   learner stays on Settings, signed in. There is no late-success path:
   once the 10 s limit has fired, whatever the aborted `signOut` promise
   does later (it rejects with the abort, or a response that raced the
   abort resolves) is ignored, never clears and never reloads (a
   rejection handler is attached, so it is never unhandled). So nothing
   is ever cleared without decision C's check: answers the learner
   records after the message stay in the outbox. Accepted, named in the
   PR body: if the server ended the session although the request was
   aborted (it arrived, the answer didn't), the device is signed out on
   the server while the outbox and the settings stay until the next
   sign-in as the same user sends them; that is the "session ends
   without a log out" residual in the Goal, and the plan has no
   signed-out check on the next load to clear it (the follow-up sweep in
   the Goal would cover it). The success path runs at most once per
   module (a flag at module level in `settings-entry.tsx`, not a ref per
   mounted entry, since leaving Settings and coming back mounts a fresh
   entry; it is reset when the page reloads, which is the success path's
   end; `src/app/settings/settings-entry.test.tsx` resets it between
   tests with `vi.resetModules()` and a dynamic
   `await import("./settings-entry")` in `beforeEach`. The repo has no
   `resetModules` use yet, and the reset also re-evaluates the real
   modules the entry imports, so: every `vi.mock` factory in the file
   (`use-progress`, `auth-client`, `next/navigation`) takes its mocks
   from `vi.hoisted`, so they survive the reset; a module the file
   spies on (`@/client/sound`, the "saves the Sounds switch" test at
   `settings-entry.test.tsx:83`) is imported dynamically after the
   reset as well, so the spy sits on the instance the fresh entry
   calls; and no existing assertion is loosened or dropped to get the
   file green. Production code
   exports no reset), so a second tap's `logOutAndClear` after "signed out after all"
   never clears or reloads twice. Only after a sign-out
   that counts as done (or "signed out after all"):
   `clearLocalData(userId)`, then `window.location.replace("/")`,
   whatever `clearLocalData` reports; on `rowsCleared: false` it first
   awaits the result's `deleteDone` promise once (not `deleted`: a
   `blocked` event that a `success` follows a moment later, as when a
   second tab on this code closes after its transaction, must not end the
   wait), raced against 1 s, so the
   rows have one more chance to go before the reload (if they still
   survive, that is the rows-left residual in the Goal, which the PR
   body names, step 6). `onLogOut`:
   `total` 0 → `logOutAndClear`. `"unreachable"` → no dialog, no
   `signOut`, nothing cleared, the "needs a connection" message shows
   and Log out works again. Otherwise the log out dialog opens: with `answers`
   above 0 it shows that count of answers; with `answers` 0 (only other
   events unsent) or `"unknown"` it shows the sentence without a count.
   "Log out anyway" → `logOutAndClear`; "Stay" closes the dialog, nothing
   is cleared, no `signOut`. `onLogOut` is ignored while one is running
   (a ref guard in `settings-entry.tsx`; the row itself is not disabled,
   since `SettingsPage` and `SettingsTapRow` aren't 34's files), so a
   second tap never starts a second `prepareLogOut` or `signOut`. The
   guard is released when the run ends: when `prepareLogOut` ended in
   `"unreachable"`, when the dialog closes on "Stay", and otherwise only
   when `logOutAndClear` returns, which is after its `getSession` check
   answered or hit its 5 s, not at the 10 s sign-out limit (a tap
   between the limit and the check's answer would start a second run
   that the first run's "signed out after all" then clears and reloads
   under). The
   dialog's `onConfirm` is `() => Promise<boolean>`: true when signed out
   (the page then reloads; the dialog stays busy until it does), false
   when the sign-out failed; on false the dialog closes and Settings
   shows the "needs a connection" message, and Log out works again.
   `logOutAndClear` runs to its reload even if `SettingsScreen` unmounts
   meanwhile (a successful `signOut` makes `useSession()` return null and
   `BackHome` calls `router.replace("/")`): it holds no state of the
   component after `signOut` resolves. The full reload (not `router.replace`) is what
   drops the module-level device settings in `use-device-settings.ts` →
   verify:
   `local-data.test.ts` with a stubbed `fetch`:
   - an accepting server → the events reach the stub,
     `unsent: { total: 0, answers: 0 }`;
   - `it.each([503, 401, 409])` with one answer and one time event
     queued and `authClient.getSession` stubbed to reject →
     `unsent: { total: 2, answers: 1 }`, the rows are still
     there (nothing cleared by `prepareLogOut` itself), and `getSession`
     never called (a fetch that got any response never takes the way to
     `"unreachable"`; red against a `prepareLogOut` that reads
     "rows left and `getSession` fails" as unreachable without the fetch
     wrapper);
   - a throwing fetch (`TypeError`, as offline) with the same two rows
     and `authClient.getSession` rejecting (as offline; every
     `"unreachable"` case below stubs it that way unless it says
     otherwise) → `unsent: "unreachable"`, the rows still there;
   - a lesson, an answer and a time event queued and a failing server
     (503) → `{ total: 3, answers: 1 }`; only a time event → `{ total: 1,
     answers: 0 }` (both with `getSession` stubbed to reject and asserted
     never called);
   - nothing queued and a fetch that would throw → `{ total: 0, answers:
     0 }` and the fetch never called;
   - a fetch that never settles → still unresolved at 4.9 s, resolves
     within 5.5 s with `"unreachable"` and the request's signal aborted; a
     fetch that resolves (200) at 4.9 s → `{ total: 0, answers: 0 }` and
     the signal not aborted (the 5 s limit tested from both sides; fake
     timers with `toFake: ["setTimeout", "clearTimeout"]` (shorter than
     `src/client/sync.test.ts:46`, which also fakes the interval
     functions; the one-shot engine never starts its interval), since fake-indexeddb runs on
     `setImmediate`);
   - an unreadable outbox with no fetch started, three ways: a queue
     whose `pending()` rejects, one whose first `pending()`
     resolves `[]` (`mockResolvedValueOnce([])`, so the engine posts
     nothing and makes no fetch call) and never settles on the re-read
     (→ still unresolved 0.4 s after that first read, settled by
     0.5 s, so the 0.5 s limit is proven apart from the 5 s one), and a
     `queueFor` that throws. In all three the fetch stub is never called
     and `deleteDatabase` is not called; with `getSession` resolving (a
     session, and `{ data: null, error }`) → `unsent: "unknown"` and
     `getSession` called once (the server answered, so the dialog
     opens); with `getSession` rejecting → `"unreachable"`; with it
     never settling → unresolved 1.9 s after it was asked,
     `"unreachable"` right after 2 s (red against a `prepareLogOut` that
     returns `"unknown"` without the probe). The same `[]` first read
     with a re-read resolving one answer at 0.4 s →
     `{ total: 1, answers: 1 }` and `getSession` (stubbed to reject)
     never called (the 0.5 s limit tested from below; counts with no
     fetch started take no probe);
     `pending()` resolving two rows once and then rejecting, with a
     throwing fetch → `"unreachable"`; the same with `getSession`
     resolving (a session) → `"unknown"`, not `"unreachable"` (the server
     answered, so the re-read's result stands and the dialog opens); the
     same two rows then a rejecting `pending()`, with a fetch answering
     503 → `"unknown"` and `getSession` never called;
   - a `pending()` that never settles on any call (so no fetch is ever
     started and the re-read also uses its 0.5 s), with `getSession`
     resolving a session →
     still unresolved at 4.9 s, `"unknown"` by 5.5 s, the fetch stub never
     called and `getSession` called once; with `getSession` never
     settling → still unresolved at 7.4 s, `"unreachable"` by 7.5 s (the
     stated bound on this way too);
   - a throwing fetch with two rows and `getSession` resolving (a
     session, and `{ data: null, error }`) → `{ total: 2, answers: 1 }`
     (the same answer and time event as above),
     not `"unreachable"`; with `getSession` rejecting, and never settling
     (→ unresolved at 1.9 s after it was asked, `"unreachable"` right after
     2 s) → `"unreachable"`; with `getSession` resolving a session at
     1.9 s after it was asked → `{ total: 2, answers: 1 }`, not
     `"unreachable"` (the 2 s limit tested from below); all three legs
     hung (a mocked queue whose first `pending()` resolves the same two
     rows, so the engine starts a fetch, and every later `pending()` never
     settles, so the 0.5 s re-read is used up; a fetch that never settles;
     a `getSession` that never settles) → still unresolved at 7.4 s,
     `"unreachable"` by 7.5 s (the stated bound; on the real
     fake-indexeddb queue the re-read settles at once, so the bound is
     only reachable with the re-read hung);
   - more than `MAX_EVENTS_PER_BATCH` (`src/contracts/api.ts`) rows
     queued (`drain` in `src/client/sync.ts:246-259` posts one batch per
     call and stops at the first failure), the first fetch call answering
     200 and the second throwing, `getSession` rejecting → `"unreachable"`,
     and the re-read holds only the second batch's rows (the rule reads
     the last call, not the first; red against a wrapper that records only
     the first call);
   - a fetch that resolves 200 on every call → the signal of every fetch
     call is not aborted after `prepareLogOut` resolves (so `stop()` was
     not called; the engine is created inside `prepareLogOut`, so it is
     observed through the signal, not a spy) and the result `{ total: 0,
     answers: 0 }` (the flag isn't tied to `stop()`).
   `settings-entry.test.tsx` (`location` stubbed as in
   `use-delete-account.test.tsx:14`, `clearLocalData` and `prepareLogOut`
   mocked; a `signOut` that succeeds resolves `{ data: { success: true
   }, error: null }` in every case below, and "resolving without error"
   means that value):
   - `total` 0 → `signOut`, then `clearLocalData("u1")`, then
     `location.replace("/")`, in that order (`router.replace` not
     called holds here only because `authClient` is mocked; the e2e
     covers the real unmount); the existing "logs out to the start" test is rewritten to
     assert exactly this;
   - `{ total: 3, answers: 2 }` → the dialog shows 2 and nothing is
     cleared until a choice; "Log out anyway" → `signOut`, clear, reload;
     "Stay" → no clear, no `signOut`;
   - `{ total: 1, answers: 0 }` and `"unknown"` → the dialog shows the
     sentence without a count, nothing is cleared, no `signOut` until
     "Log out anyway";
   - `"unreachable"` → no dialog, no `signOut`, `clearLocalData` and
     `location.replace` not called, the "needs a connection" message
     shown; a new click on Log out calls `prepareLogOut` again; and
     `{ total: 2, answers: 1 }` (the 503 case) still opens the dialog, so
     the two outcomes are told apart;
   - a double click on Log out → one `prepareLogOut`, one `signOut`;
   - a double click on "Log out anyway" (slow `signOut`) → one `signOut`,
     one `clearLocalData`;
   - after a failed `signOut` (both failure kinds, on the `total` 0 path
     and on "Log out anyway") and after "Stay", the dialog is closed and
     a new click on Log out calls `prepareLogOut` again;
   - `signOut` rejecting, and `signOut` resolving with `{ error }`, each
     on the `total` 0 path and on "Log out anyway", with `getSession`
     returning a session → `clearLocalData` not called,
     `location.replace` not called, the "needs a connection" message
     shown; the same with `getSession` rejecting, with it resolving `{
     data: null, error: { status: 500 } }` (a server error is never "no
     session"), and with it never settling;
   - `getSession` never settling → no message at 4.9 s after it was
     asked, the message right after 5 s; `getSession` resolving no
     session (`{ data: null, error: null }`) at 4.9 s →
     `clearLocalData("u1")` and `location.replace("/")` (the 5 s limit
     tested from both sides);
   - signed out after all, each on the `total` 0 path and on "Log out
     anyway": `signOut` rejecting, and `signOut` resolving `{ error }`,
     with `getSession` returning no session → `clearLocalData("u1")` and
     `location.replace("/")`; the same with `getSession` returning a
     session for user `u2`; `getSession` resolving `{ data: "<html>…",
     error: null }` and `{ data: { user: {} }, error: null }` → not signed
     out: no clear, no reload, the message;
   - a sign-out answer that isn't Better Auth's, each on the `total` 0
     path and on "Log out anyway": `signOut` resolving `{ data:
     "<html>…", error: null }`, `{ data: null, error: null }` and
     `{ data: { success: false }, error: null }` → `getSession` is asked;
     with it returning a session for this user → `clearLocalData` and
     `location.replace` not called, the message shown (red against a
     success path taken on any result without `error`); with it
     returning no session → `clearLocalData("u1")` and
     `location.replace("/")`;
   - `signOut` never settling → no `getSession`, no clear at 9.9 s;
     `getSession` asked after 10 s; `signOut` resolving at 9.9 s → the
     success path, no `getSession` (the 10 s bound tested from both
     sides); after the 10 s limit, with `getSession` still unanswered,
     a click on Log out at 11 s doesn't call `prepareLogOut` again (on
     the `total` 0 path, where no dialog covers the row); once
     `getSession` returns a session → the message, no clear, and a new
     click on Log out calls `prepareLogOut` again (the ref guard is
     released when `logOutAndClear` returns, not on the limit and not
     when `signOut` settles; red against a guard released on the limit);
     `getSession` returning no session → clear and reload, once each,
     also with that click at 11 s;
   - the abort: `signOut` never settling → the `signal` passed in its
     `fetchOptions` is not aborted at 9.9 s and is aborted right after
     10 s;
   - no late success: a `signOut` stub that ignores the abort and
     resolves without error at 12 s, after `getSession` returned a
     session at 10 s → the message shows at 10 s, and `clearLocalData`
     and `location.replace` are never called (still not at 60 s; red
     against a kept late-success path); the same stub resolving
     `{ error }`, and rejecting, at 12 s → nothing more happens and no
     unhandled rejection (vitest fails the run on one); after
     `getSession` returned no session at 10 s, the same late resolve
     at 12 s → `clearLocalData` and `location.replace` called exactly
     once each (by "signed out after all", not by the late promise);
   - once per module: "signed out after all" with a `location.replace`
     stub that doesn't navigate, then Settings unmounted and mounted
     again and Log out tapped with the same outcome → `clearLocalData`
     and `location.replace` called exactly once each (red against a ref
     per mounted entry);
   - `clearLocalData` (mocked) resolving with `rowsCleared: false` after
     a successful sign-out, with fake timers (every timed case in this
     file and in `log-out-dialog.test.tsx` uses `vi.useFakeTimers({
     toFake: ["setTimeout", "clearTimeout"] })` and advances with `await
     act(() => vi.advanceTimersByTimeAsync(n))`, never `waitFor`, which
     stalls under fake timers): its `deleteDone` promise
     resolving at 300 ms → `location.replace` not called at 299 ms,
     called right after 300 ms; `deleted` resolving `"blocked"` at once and
     `deleteDone` resolving at 300 ms → still not called at 299 ms (the
     wait doesn't end on `"blocked"`), called right after 300 ms; a
     `deleteDone` promise that never settles →
     `location.replace` not called at 0.9 s, called by 1.1 s; with
     `rowsCleared: true` → `location.replace` called without waiting on
     `deleteDone`;
   - the mocked `useSession` returning null once `signOut` resolves (the
     screen unmounting) → `clearLocalData("u1")` and
     `location.replace("/")` are still called;
   - the delete dialog confirmed as user `u1` → the hook receives `"u1"`
     (`clearLocalData` called with `"u1"` on success).
   `log-out-dialog.test.tsx`: renders the count (1 and 2 answers, so the
   singular is pinned) and the unknown variant, both buttons, focus and
   Escape behave like the delete dialog (Escape = Stay); and, as
   `delete-account-dialog.test.tsx:62`, with an `onConfirm` that never
   settles it confirms once, disables both buttons and ignores Escape
   and "Stay" while logging out; with an `onConfirm` resolving false it
   calls `onClose` and its buttons are enabled again; with an `onConfirm`
   resolving true, `onClose` is not called and both buttons stay
   disabled. Tests read strings
   from `LOG_OUT_COPY`, except one literal "uses the agreed copy" test
   that pins the whole `LOG_OUT_COPY` object with `toEqual` (as
   `delete-account-dialog.test.tsx:96-104` does) and the rendered body
   for 1 and for 2 answers as literals (so a wrong singular fails); it holds Bjarne's approved wording (blocked.md "orchestrator night
   run approvals", item 2), with that test's run shown in
   the PR body. Each test fails on main, shown red,
   then green.
3. Delete clears everything. In `useDeleteAccount`, after
   the delete answers "deleted" (below), `await clearLocalData(userId)` (the
   account and its events are gone on the server, so nothing is left to
   send), then `window.location.replace("/")`, whatever it reports; on
   `rowsCleared: false` it first awaits `deleteDone` once, raced against
   1 s, as log out does. The hook takes `userId` as an argument; Settings
   passes `data.user.id`. Before it sends anything the hook confirms
   whose session the cookie holds: `DELETE /api/account` acts on the
   cookie's user, so a stale tab still showing `u1` while the cookie
   holds `u2` (another tab signed out and in as someone else) would
   delete `u2`'s account and then clear `u1`'s outbox. It asks
   `authClient.getSession()` once (a fresh request, not the `useSession`
   store), raced against 5 s: a session whose `user.id` equals `userId`
   → the delete goes ahead as below; a session for another user (a
   non-empty `user.id` different from `userId`) → it sends no DELETE,
   clears nothing and calls `window.location.replace("/")`, so the tab
   shows whoever is signed in now, and `onConfirm` resolves `true`;
   signed out (`error` null and `data` null) → a failed delete, the same
   as the 401 answer below: no DELETE, nothing cleared, no reload, the
   failure shown, the dialog open, `onConfirm` resolves `false`. A
   reload there would land on the first-visit page, the page a real
   delete ends on, although nothing was deleted and the outbox and the
   settings are still on the device (the one exception is the retry
   after a lost answer, below); an error, a rejection, a non-session
   `data` or no answer within 5 s → a failed delete as well (nothing
   sent, nothing cleared, the failure shown, the dialog open). The hook sends `DELETE /api/account` itself instead of
   calling `deleteAccount()` (`auth-actions.ts:78-87` returns false for
   every failure, a 401 from `requireSession` included, and that file is
   plan 32's), and tells three results apart: deleted (a 2xx whose body
   parses with `deleteAccountResponseSchema` from `src/contracts/api.ts`),
   refused (any other HTTP answer: 401, 429, 5xx), and no answer (the
   fetch rejected, or a 2xx whose body doesn't parse). Refused is a
   failed delete: clears nothing, keeps today's behavior, and never asks
   the session (an expired session also answers 401 while the account
   still exists). Only no answer can be a lost response (the server
   deleted the account and the answer never arrived, and a retry then
   fails for good): the hook asks `authClient.getSession()` once, raced
   against 5 s: signed out (same rule as step 2: `error` null and `data`
   null or a non-empty other user id) → the success path above; anything
   else → a failed delete. Accepted limit, named in the PR body: "no
   answer" plus "no session" can also be a session that had already
   ended (expired, or ended in another tab) while the DELETE never
   reached the server; the client can't tell that apart from a lost
   answer without a server signal, so the device is cleared and the
   account stays (the learner can sign in again and delete again). The
   session is gone either way, so clearing the device is right; only the
   "deleted" reading may be wrong. A retry after a lost answer: when a
   DELETE ended in no answer and the probe didn't read signed out (the
   failure shown, the dialog open), the hook remembers it in a ref
   (`unconfirmed`, per mounted hook). On the next confirm, while
   `unconfirmed` is set, a pre-check reading signed out or another
   user's session takes the success path (`clearLocalData(userId)`, then
   `window.location.replace("/")`, `onConfirm` resolves `true`) instead
   of the failed delete or the plain reload, since the
   first DELETE may have deleted the account and its answer and the
   probe both went missing; without it, that device would keep the
   deleted account's outbox and device settings for good (blocked.md
   "34 client-cleanup unconfirmed delete", decided A: the device is
   cleared and the deleted screen shows). The ref is set by nothing
   else: not by a refused DELETE (the server answered, the account
   still exists) and not by a failed pre-check (nothing was sent). A
   later DELETE that is refused resets it (the server answered this
   request, so the account exists and the earlier attempt is
   superseded); a later DELETE that again ends in no answer with the
   probe not reading signed out keeps it set. Accepted, named in the PR
   body: if the first DELETE only reaches the server late, the retry's
   pre-check can still read this user's session and its DELETE then
   answer 401; the ref is reset, the next confirm is a failed delete,
   and the outbox and settings stay as in the "session ends without a
   log out" residual. So with `unconfirmed`
   unset, a pre-check reading signed out is always the failed delete
   above and one reading another user's session the plain reload, and
   neither ever calls `clearLocalData`. `deleteAccount` in `auth-actions.ts` stays with its own
   test; `pnpm knip` stays green, and if knip reports it unused the lead
   `/escalate`s (removing it is plan 32's file) → verify:
   `use-delete-account.test.tsx` mocks `src/client/local-data.ts` and
   `src/client/queue.ts` only in part (`vi.mock` with `importActual`,
   `clearLocalData` and `emptyQueue` wrapped in `vi.fn`, so the order
   test swaps in a mock and the held-connection and never-settling
   cases run the real functions), mocks `authClient.getSession`, imports
   `fake-indexeddb/auto`, and uses a fresh user id per test. In every
   case below except the pre-check cases, the first `getSession` call (the
   pre-check) answers with this user's session, and "`getSession`
   returning …" means the second call (the probe): success →
   clear is called with the user id before `location.replace`; a
   rejecting fetch, and a 200 whose body doesn't parse, each with
   `getSession` returning a session for this user (and with it resolving
   `{ data: null, error }`, and rejecting) → `getSession` called twice
   (the pre-check, then the probe),
   clear not called, no reload, the failure shown and the dialog open
   (red against a hook that reads a same-user session or a 500 as signed
   out); `getSession` resolving non-session `data` (`"<html>…"`, `{ user:
   {} }`) after a rejecting fetch → not signed out, same as above; the
   accepted limit pinned: a rejecting fetch with `getSession` returning
   no session → clear and reload (the test names it the accepted limit); a DELETE answering 401 (and 429, 500) with the probe stubbed to no
   session → `getSession` called once (the pre-check only), clear not called, no reload, the
   failure shown and the dialog open; a rejecting fetch, and a 200 whose
   body doesn't parse, each with `getSession` returning no session, and
   with it returning a session for `u2` → clear and reload; with `getSession` never settling, no
   failure shown and no clear at 4.9 s, the failure shown right after
   5 s, and with it resolving no session at 4.9 s → clear and reload
   (the 5 s limit tested from both sides); `rowsCleared: false` with `deleteDone`
   resolving at 300 ms → no reload at 299 ms, reload right after 300
   ms (also with `deleted` resolving `"blocked"` at once), and with
   `deleteDone` never settling → no reload at 0.9 s, reload by
   1.1 s, and with `rowsCleared: true` → reload without waiting on
   `deleteDone` (fake timers as in step 2); with the real
   `clearLocalData` on `fake-indexeddb` and a second connection held
   open, the `location.replace` stub (which is synchronous) reads
   `DEVICE_SETTINGS_KEY` at once and starts the row count through the held
   connection, storing both as a promise; the test awaits that promise
   and finds 0 and null; with
   `emptyQueue` stubbed to never settle, `location.replace("/")` still
   follows within 2.5 s. The pre-check: `getSession` returning a
   session for `u2` while the hook runs for `u1` → `fetch` not called
   for `DELETE /api/account`, `clearLocalData` not called, `location.replace("/")`
   called once, and `veidi-queue-u1` on `fake-indexeddb` still holds its
   rows, and `onConfirm` resolves `true`; returning signed out (`{ data:
   null, error: null }`) on a first confirm → `fetch` not called for
   `DELETE /api/account`, `clearLocalData` not called,
   `location.replace` not called, the failure shown, the dialog open,
   `onConfirm` resolves `false`, and `veidi-queue-u1` still holds its
   rows (red against a hook that reloads to the first-visit page as if
   deleted); the retry after a lost answer: a
   first confirm with a rejecting DELETE and the probe returning this
   user's session (failure shown), then a second confirm whose pre-check
   returns signed out (and, separately, a session for `u2`) → no second
   DELETE, `clearLocalData("u1")` called before `location.replace("/")`
   and `onConfirm` resolves `true` (red against a hook without the
   `unconfirmed` ref, which fails or reloads without clearing); the ref
   is not set by anything else: a first confirm whose DELETE answers
   401 (and 500), and separately a first confirm whose pre-check fails
   (`{ data: null, error }`), then a second confirm whose pre-check
   returns signed out → no DELETE, `clearLocalData` not called, no
   reload, the failure shown; the same two first confirms, then a
   second confirm whose pre-check returns a session for `u2` →
   `clearLocalData` not called, the plain reload, and `veidi-queue-u1`
   still holds its rows (red against a hook that sets the ref on every
   failed delete and drops `u1`'s unsent answers); a refused DELETE
   resets the ref: a first confirm with a rejecting DELETE and the probe
   returning this user's session, a second confirm whose pre-check
   returns this user's session and whose DELETE answers 500, then a
   third confirm whose pre-check returns signed out → `clearLocalData`
   not called, no reload, the failure shown (and with a session for
   `u2` → the plain reload, no clear); the ref stays set when the second
   DELETE also rejects with the probe returning this user's session: the
   third confirm's signed-out pre-check → `clearLocalData("u1")`, then
   `location.replace("/")`; a pre-check
   resolving `{ data: null, error }`, rejecting, resolving non-session
   `data`, and never settling (checked at 4.9 s: nothing sent, no
   failure yet; right after 5 s: the failure shown) → no DELETE, no
   clear, no reload, the failure shown and the dialog open; returning
   this user's session → the DELETE is sent (red against a hook that
   sends the DELETE first); returning this user's session at 4.9 s
   after it was asked → the DELETE is sent (the 5 s limit tested from
   below as well). Red on main, then green.
4. Browser check → verify: `e2e/client-cleanup.test.ts` on both projects,
   with this worktree's own preview port, eight tests, all online (there
   is no service worker, so an offline reload would land on the browser's
   error page and prove nothing; "unreachable" is simulated with
   `page.route(..., r => r.abort())`). Each test starts with `freshDatabase()`
   as `e2e/delete-account.test.ts:110` does and opens signup first
   (invite-only by default, `.claude/rules/tests.md`):
   - Settings and sign-out: sign in with a code (the helpers in
     `e2e/accounts.ts`), change one setting in Settings so
     `veidi.device-settings.v1` is written, assert the key is present, log
     out, then assert the page is the app's start page (signed out) and
     the key is absent. The row proof is the second test; this one fails
     on main because the key survives.
   - Unsent answers: sign in, read the user id from the session
     (`/api/auth/get-session` in `page.evaluate`) before anything else,
     make `POST /api/events` fail with `page.route` (fulfill 503, so the
     server answered and the result is counts, never `"unreachable"`), answer
     a card, poll the count helper until its `answers` reads 1 (the helper
     returns `{ answers, total }`, `answers` counting rows with `kind ===
     "answer"`: one answer also writes a time event; the enqueue is fire
     and forget), open Settings and log out: the dialog shows exactly 1; "Stay"
     → open `veidi-queue-<userId>` by name in `page.evaluate` and count
     more than 0 rows, still signed in; log out again, "Log out anyway" →
     wait for the full reload (the `page.waitForEvent("load")` promise is
     created before the click and awaited together with it in
     `Promise.all`, so the load can't be missed), assert the
     start page (signed out), then open `veidi-queue-<userId>`
     by name and the helper's `total` is 0. Opening by name works on both projects; no
     `indexedDB.databases()`, never skipped. The count helper returns 0
     when the opened database has no `outbox` store
     (`objectStoreNames.contains("outbox")`, the case where the delete
     went through and the open created a fresh one) and deletes the
     database it created. Counting rows instead of
     checking that the database is gone keeps the test valid if the start
     page's live engine re-creates an empty database.
   - Delete: sign in, write a setting, answer a card with `POST
     /api/events` fulfilled 503, poll until the helper's `answers` reads 1
     (`DELETE /api/account` and `get-session` are not routed),
     delete the account, wait for the first-visit page (the new file defines its own
     `expectFirstVisit`, a copy of the unexported one in
     `e2e/delete-account.test.ts:86`, used as at :144), then assert the key is
     absent and `veidi-queue-<userId>` has `total` 0 (same count helper).
   - Stale tab on delete: one context, page A signed in as `u1` (read its
     id from the session as in the unsent-answers test), answer a card
     with `POST /api/events` fulfilled 503 and poll until the helper's
     `answers` for `u1` reads 1, open Settings in A; then end `u1`'s
     session through `context.request.post("/api/auth/sign-out", {
     headers: { origin: <baseURL> } })` (Better Auth refuses a sign-out
     without an origin with 403; the test asserts the answer is 200; the
     context's cookies, no page involved, so A's IndexedDB is untouched)
     and sign in as `u2` in page B with the `e2e/accounts.ts` helpers.
     Back in A, assert it still shows `u1`'s Settings (the signed-in
     email on the page), then delete the account →
     no `DELETE /api/account` was sent (a `page.on("request")` counter),
     A reloads and shows `u2` signed in (not the first-visit page),
     `context.request.get("/api/auth/get-session")` still returns `u2`,
     and `veidi-queue-<u1 id>` still has `answers` 1. Fails on main,
     where the DELETE removes `u2`'s account.
   - Two tabs: two pages in one context signed in as the same user, B on
     the home page; log out in A (nothing unsent), sign in again in A as
     the same user, answer a card with `POST /api/events` fulfilled 503, and
     the home page loads and the count helper's `answers` reads 1 within
     10 s (a delete that B held never wedges A's queue). This one is a
     regression guard and passes on main (there log out never deletes
     the database); it is exempt from "fails on main" and is shown red
     once against this branch's build with the `blocking` handler in
     `openQueue` removed, output in the PR body. If it can't be made red
     that way, it is dropped and the unit cases in step 1 (the second
     tab's queue, `deleted` `"success"`) carry the guarantee.
   - Unreachable server: sign in, write a setting in Settings and assert
     the key is present, answer a card with `POST /api/events`
     aborted (`route.abort()`), poll until the helper's `answers` reads
     1, open Settings, and only then (once Settings has rendered, so the
     page's own session read is done) also abort
     `**/api/auth/get-session` with `page.route`, because `prepareLogOut`
     asks `getSession` before it reports `"unreachable"` and a real answer
     would open the dialog. Log out → no dialog appears, the "needs a
     connection" message shows, no `POST /api/auth/sign-out` was sent
     (a `page.on("request")` counter), the settings key and the row are
     still there, and `page.request.get("/api/auth/get-session")` (an
     `APIRequestContext` call, which `page.route` doesn't intercept, with
     the page's cookies) still returns the user.
   - Content blocker: the same, but only `POST /api/events` aborted and
     `get-session` left alone → the dialog opens with 1 answer (the
     server answered the reachability check), "Stay" closes it and
     nothing is cleared.
   - Failed sign-out: sign in, write a setting, answer a card with `POST
     /api/events` fulfilled 503 (the server answers, so the dialog
     opens), and make `POST /api/auth/sign-out` fail with
     `page.route` (fulfill 500, then a second run with `abort`); log out,
     "Log out anyway" → the "needs a connection" message shows, the
     settings key is still present, the helper's `answers` is still 1,
     and `/api/auth/get-session` still returns the user (this runs the
     real Better Auth client, not a mock).
5. Screenshots of the dialog at 375 px, light and dark, both variants,
   in `.claude/review-assets/34-client-cleanup/` → verify: the files
   exist and the design lens gets them.
6. Gates → verify: `bash scripts/ci-local.sh` green,
   `pnpm exec playwright test` green on both projects; this output and
   every step's red and green runs go in the code PR's body (also the
   step 5 screenshot files, the knip check, and the two-tab e2e's red
   run without the `blocking` handler: command output a docs-only diff
   can't show). The PR body also names every residual case of the Goal
   and what closes each: the stale-tab delete guard is a client check
   followed by a separate
   request, so a cookie that changes between the `getSession` answer
   and the DELETE (one round trip) is not covered, a known limit for
   the beta; the server check that closes it (`X-Veidi-User` on the
   DELETE, answered with 409 on a mismatch as `POST /api/events` does,
   `src/app/api/events/route.ts:32-34`) is not plan 34's and is recorded
   in `docs/plans/blocked.md` as a follow-up before the public launch;
   the rows-left residual, rows left when `emptyQueue` fails or
   hits its 2 s limit and the database delete also fails (an unopenable
   database, quota), which the follow-up sweep of `veidi-queue-*` on
   sign-in or first visit must cover; a stale `u1` tab's Log out ends
   `u2`'s session (accepted for the beta), for which the follow-up reuses
   step 3's `getSession` pre-check in `logOutAndClear`; and the
   aborted sign-out the server completed anyway (step 2). The PR body
   lists every `LOG_OUT_COPY` string beside Bjarne's approved wording
   (blocked.md "orchestrator night run approvals", item 2: used word
   for word, no further OK needed).

## Done when

- Log out sends the outbox within 5 s; with nothing unsent it signs out,
  then clears the outbox and settings and reloads; with unsent or
  unreadable answers the learner chooses, and "Log out anyway" leaves 0
  rows and no settings at the time of the log out, "Stay" changes nothing. A sign-out that fails
  clears nothing, doesn't reload and says log out needs a connection; a
  sign-out still unanswered at 10 s is aborted and never clears or
  reloads later, so nothing is cleared without the unsent check. A
  sign-out answer counts as done only with `data.success === true`. A server that
  can't be reached gets the message straight away, with no dialog, also
  when the outbox can't be read.
- Delete leaves 0 outbox rows and no device settings at the time of the
  delete, even with another tab open, also when its response was lost (a
  refused delete, a 401 included, is never read as deleted), and a
  second tab on this PR's code never wedges a later sign-in's queue (a
  tab from before this PR can until it closes: the old-tab residual).
  A tab showing one user while the cookie holds another never sends the
  delete and clears nothing (it reloads to whoever is signed in). A
  delete confirmed in a tab whose session has ended sends nothing,
  clears nothing and shows the failure with the dialog open; only after
  an earlier DELETE that got no answer does it clear the device and
  reload.
- Every time limit (5 s flush, 0.5 s re-read, 2 s reachability probe,
  2 s empty, 1 s delete wait on log out and on delete, 10 s sign-out,
  5 s session check on log out and on delete) is tested from both sides,
  and `prepareLogOut` settles within 7.5 s.
- Every step's test fails on main and passes here (the two-tab e2e is a
  regression guard, shown red against a build without the `blocking`
  handler instead); the e2e runs on both
  projects; CI green; the four-lens review has no blocking findings;
  `LOG_OUT_COPY` holds Bjarne's approved wording word for word.

## Commits

`feat(client): clear the outbox and device settings` ·
`feat(ui): log out sends the outbox and asks before dropping it` ·
`feat(client): account delete clears local data` ·
`test(test): log out leaves no learner data in the browser`.
