# 40 settings-offline-line

Wave 8 · depends on 39 (merged) · lane `ui` · branch `pr/40-settings-offline-line` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/40-settings-offline-line` moves the "needs a connection" message on
Settings from the bottom bar to a line under the Log out row and lands
four test tightenings from plan 34's review; its verifies (test output,
the red runs of steps 2 and 3, the screenshots' paths) go in that PR's
body.

## Goal

On Settings, a log out that can't reach the server says "Logging out
needs a connection. Try again when you're online." Today that message is
a `role="alert"` bar pinned to the bottom edge (`OfflineNotice`,
`src/app/settings/settings-entry.tsx:165-178`, `sticky bottom-0`, 66 px
high at 375 px). At 375 × 812 with the page unscrolled the Log out label
sits at y 741 to 765, so the bar covers the row it belongs to.

Decided by Bjarne on 2026-10-02 (blocked.md "34 client-cleanup offline
message placement", A, and "orchestrator morning decisions", item 3a);
nothing in this list is reopened:

- The message is a line under the Log out row inside the Account panel,
  shown the way the delete dialog shows its failure line. The bottom bar
  goes.
- The words stay as approved (blocked.md "orchestrator night run
  approvals", item 2): `LOG_OUT_COPY.offline` in
  `src/components/save-progress/copy.ts`, not touched.
- `SettingsPage` may get one optional prop for the line. Nothing else
  about Settings changes: no copy, no other layout.
- The four test tightenings kept in
  `.claude/review-assets/34-client-cleanup/notes-after-merge.patch` (main
  checkout, gitignored) land with it.

What "the way the delete dialog shows it" is, from the code
(`src/components/save-progress/delete-account-dialog.tsx:80-84`): a `<p
role="alert">` with the classes `text-wrong m-0 text-sm`, rendered only
while the failure holds, so a screen reader hears it when it appears. The
new line is the same element with the same three classes, plus padding
only (`px-4 pb-3`, the row's own `px-4`, so the text starts under the
"Log out" label). `--wrong` on `--paper-2` is 5.38:1 light and 6.76:1
dark (computed from the values in `src/app/globals.css`), the pair the
bar already uses.

Two details follow from the code. Bjarne confirmed both on 2026-10-02
(the State line of "34 client-cleanup offline message placement": no rule
between the row and the line, and the line scrolls itself into view):

- The line sits outside the row's `<button>`, as its next sibling, both
  in one wrapper that is the Account panel's child. Inside the button it
  would become part of the button's name ("Log out Logging out needs…"),
  and as a direct child of the panel it would get the panel's 2 px rule
  above it (`[&>*+*]:border-t-2` in
  `src/components/settings/settings-group.tsx`) and read as a row of its
  own. So `SettingsTapRow` needs no prop and is not touched.
- The message stays fully in view after the tap. Main guarantees that
  today (the bar is pinned, and `e2e/client-cleanup.test.ts:175` asserts
  `toBeInViewport({ ratio: 1 })`). A line in the page flow loses it: at
  375 × 812 unscrolled the row ends near y 781, and a two-line message
  with its padding would end near y 835, below the fold. So the line
  scrolls itself into view when it appears, with `scrollIntoView({ block:
  "nearest" })`, which moves nothing when the line is already in view.
  The assertion at line 175 stays as it is. On the "Log out anyway" path
  the line appears while the log out dialog is still open and holds the
  page's scroll lock, so that path gets its own check (step 3).

## Owns

- `src/components/settings/settings-page.tsx` (the optional prop, the
  line under the Log out row and its wrapper).
- `src/components/settings/settings-page.test.tsx`.
- `src/app/settings/settings-entry.tsx` (the offline notice component and
  its use go; the prop is passed. The log out logic stays as it is,
  unless step 3's fallback is needed).
- `src/app/settings/settings-entry.fixtures.tsx` (one stub in the reset
  helper and one assertion in the not-cleared helper, step 2).
- `e2e/client-cleanup.test.ts` (the tests "with the server unreachable
  log out says so and clears nothing" and "a failed sign-out says so and
  keeps the user, the settings and the answer", the import they need, and
  the patch's one line in the stale-tab test).
- `src/app/settings/settings-entry.log-out-reload.test.tsx` (the patch's
  hunks only).
- `src/client/local-data.log-out.test.ts` (the patch's hunks only).
- `src/client/queue.test.ts` (the patch's hunk, with the matcher step 4
  names).

## Off limits

- Everything else. By name: `src/components/settings/settings-tap-row.tsx`
  and `settings-group.tsx` (not needed, see Goal),
  `src/components/save-progress/**` (the copy and the delete dialog are
  read, not changed; `log-out-dialog.tsx` too, also for step 3's
  fallback), `src/app/dev/screens/**`, `e2e/client-cleanup.ts`,
  `e2e/axe.ts`, the other `settings-entry.*.test.tsx` files,
  `src/contracts/**` (step 4 imports a constant from it, nothing more),
  `docs/design/**`.
- No new copy, no changed copy, no new dependency.
- An axe finding on Settings that is not about the new line is not this
  plan's to fix and never becomes an entry in `e2e/axe.ts`: `/escalate`.
- `src/app/dev/screens/home.tsx` renders `SettingsPage` in its
  `SettingsDemo` (lines 35 to 64), but `HomeScreens` is rendered only by
  `home.test.tsx`, not by `/dev/screens` (`page.tsx` does not import it).
  The new prop is optional, so that file compiles unchanged, and the
  screenshots come from the real `/settings`.

## Read first

- blocked.md in the main checkout: "34 client-cleanup offline message
  placement", "34 client-cleanup offline log out", "orchestrator night
  run approvals" (item 2), "orchestrator morning decisions" (item 3a).
- `src/app/settings/settings-entry.tsx` (`useLogOut`, lines 121 to 163,
  and `OfflineNotice`), `src/app/settings/settings-entry.fixtures.tsx`
  and the four `settings-entry.log-out*.test.tsx` files that use it.
- `src/components/settings/settings-page.tsx`, `settings-page.test.tsx`,
  `settings-tap-row.tsx`, `settings-group.tsx`.
- `src/components/save-progress/delete-account-dialog.tsx` (lines 80 to
  84), `copy.ts` (`LOG_OUT_COPY`) and `log-out-dialog.tsx` (`useConfirm`,
  lines 35 to 55: after a failed log out it calls `onClose` only when
  `onConfirm` has resolved, so `useLogOut` has set `offline` first).
- `useScrollLock.mjs` in `node_modules/@base-ui/utils` (reach it through
  `@base-ui/react`'s own `node_modules`; version 1.8.0 here): a modal
  dialog locks the page while `open`, the release runs in a
  `setTimeout(0)` after `open` turns false, and one branch of the cleanup
  (classic scrollbars without stable `scrollbar-gutter`) writes the old
  `html.scrollTop` back.
- `e2e/client-cleanup.test.ts`, `e2e/client-cleanup.ts`, `e2e/axe.ts`.
- `.claude/review-assets/34-client-cleanup/notes-after-merge.patch` and
  the two `log-out-needs-connection-*.png` shots next to it (the bar as
  it is today).
- `.claude/rules/ui.md`, `.claude/rules/tests.md`, and the colour and
  type tables of `docs/design/spec.md` (read-only).

## Steps

1. The line in `SettingsPage`. `SettingsPageProps` gets `logOutError?:
   string | undefined` (the repo runs `exactOptionalPropertyTypes`; the
   page prints the string it is given and imports no copy). For a saved
   account the Log out row and, when `logOutError` is a non-empty string,
   `<p role="alert" className="text-wrong m-0 px-4 pb-3 text-sm">` sit in
   one wrapper element, the button first, the line as its next sibling.
   The wrapper is there with and without the line, so the panel's rule
   still sits above the Log out row and nowhere else. Without the prop
   nothing else renders differently. A guest has no Log out row and gets
   no line. The `<p>` takes a ref callback that is one module-level
   function (not an inline arrow: React would call a new function again
   on every render, and a learner who scrolled away and flipped a switch
   would be pulled back). It takes `HTMLParagraphElement | null` and
   calls `node?.scrollIntoView({ block: "nearest" })`: React calls it
   with `null` when the line unmounts, which the next tap on Log out
   does. `SettingsPage` is 57 lines against lint's 60 per
   function: put the Account panel's rows in a non-exported component in
   the same file. The file has no `"use client"` today and both importers
   are client modules; if `pnpm build` asks for the directive, add it as
   the file's first line and change nothing else → verify: new cases in
   `settings-page.test.tsx`, where a `beforeEach` sets
   `Element.prototype.scrollIntoView` to a fresh `vi.fn()` (jsdom has
   none, and the config clears no mocks between tests): (a) "shows the log out
   error as an alert right under the Log out row": with `logOutError:
   "No connection."` the one `alert` is a `P` with that text, its class
   list has `text-wrong`, `m-0` and `text-sm`, it is the
   `nextElementSibling` of `getByRole("button", { name: "Log out" })`
   (a string name matches the whole name, so this also proves the line
   is not inside the button), their parent has exactly those two
   children, and that parent's parent is the element right after the
   "Account" heading; (b) "shows no alert without a log out error", run
   once without the prop and once with `logOutError: ""`:
   `queryByRole("alert")` is null, the stub was never called, the Log out
   button's parent has one child and the button still has `min-h-14`;
   (c) "shows no log out
   error to a guest": `account: { kind: "guest" }` with `logOutError`
   set, no alert; (d) "scrolls the error into view once when it
   appears": the stub was called exactly once, on the alert element,
   with `{ block: "nearest" }`; after a rerender with `sounds: false`
   still once; after a rerender without the error (the `null` call must
   not throw) and one with it again, twice. The existing cases pass
   unchanged.

2. Settings passes the message, the bar goes. In
   `src/app/settings/settings-entry.tsx`: delete `OfflineNotice` and its
   comment (lines 165 to 178) and its use (line 229); `SettingsPage` gets
   `logOutError={logOut.offline ? LOG_OUT_COPY.offline : undefined}`.
   `useLogOut` is not changed in this step: the line shows and clears
   exactly when the bar did. In `settings-entry.fixtures.tsx`: `resetLogOutMocks` sets
   `Element.prototype.scrollIntoView` to a `vi.fn()` (every log out test
   file calls it), and `expectNotCleared` gains one line: the Log out
   button's `nextElementSibling` is `offlineMessage()`. `offlineMessage`
   stays `queryByRole("alert")`, which throws on two alerts, so a bar
   kept next to the line fails every case that reads it → verify: `grep
   -c "OfflineNotice\|sticky" src/app/settings/settings-entry.tsx`
   prints 0 (3 on main); `pnpm exec vitest run src/app/settings` is
   green with no assertion removed or weakened in the four
   `settings-entry.log-out*.test.tsx` files (`git diff origin/main...HEAD
   --stat -- src/app/settings` lists only `settings-entry.tsx`, the
   fixtures file and, after step 4, the reload test); and the place line
   can fail: with `settings-entry.tsx` taken back from `origin/main`
   (`git checkout origin/main -- src/app/settings/settings-entry.tsx`),
   `pnpm exec vitest run
   src/app/settings/settings-entry.log-out-session.test.tsx` is red on
   that line, output quoted, then `git checkout HEAD --
   src/app/settings/settings-entry.tsx`.

3. The e2e check, at the size of the decision. In
   `e2e/client-cleanup.test.ts`, test "with the server unreachable log
   out says so and clears nothing" (lines 167 to 181): after
   `chooseDark`, `page.setViewportSize({ width: 375, height: 812 })` and
   a scroll to the top; before the tap, the Log out button
   (`getByRole("button", { name: "Log out", exact: true })`) is
   `toBeInViewport({ ratio: 1 })`, so the click itself scrolls nothing.
   After the tap, line 175 stays word for word, and these are added: the
   message has `role="alert"`; the Log out button is still
   `toBeInViewport({ ratio: 1 })`; `document.elementFromPoint` at the
   button's centre is the button or inside it (nothing covers the row);
   the message's box starts at or below the button's bottom edge and ends
   at or above the top of the "Your data" heading (it is in the Account
   panel, under the row); `expectNoSeriousViolations(page)` from
   `e2e/axe.ts` with the line showing. The rest of the test stays. This
   is the e2e test that runs axe on a saved account's Settings: before
   it, only `e2e/day-one-gate.test.ts:82-84` checked Settings, as a
   guest, and `e2e/delete-account.test.ts:86-90` checked it behind the
   open dialog.

   The dialog path, in "a failed sign-out says so and keeps the user, the
   settings and the answer" (lines 231 to 253). There `useLogOut`'s `run`
   sets `offline` before the dialog closes, so the line mounts and its
   ref fires under the dialog's scroll lock. After `chooseDark` the test
   sets the same 375 × 812 viewport. In every step of the loop: a scroll
   to the top and the Log out button `toBeInViewport({ ratio: 1 })`
   before the tap on the row; after "Log out anyway", the dialog is
   `toBeHidden()` and the message is `toBeInViewport({ ratio: 1 })`. The
   lines that are there (245 to 250, `toBeVisible` included) stay.

   If that new assertion is red with the ref in place, the scroll did not
   hold under the lock. Then the scroll has to happen after the dialog
   has closed and the lock is released, inside
   `src/app/settings/settings-entry.tsx` and `settings-page.tsx` only: on
   the dialog path `useLogOut` hands the message to `SettingsPage` only
   once the dialog is closed and the lock's `setTimeout(0)` release has
   run, so the line mounts, and scrolls, on an unlocked page. The path
   without a dialog stays as it is, the message still shows on every
   failed log out, and `log-out-dialog.tsx` is not touched. The
   `settings-entry.log-out*.test.tsx` cases stay green without an edit
   (their `settle()` runs 0 ms timers); if one would need a change, or
   the assertion stays red, `/escalate` with the measured boxes. Both
   e2e projects emulate phones with overlay scrollbars, so the cleanup
   branch that writes `html.scrollTop` back runs in neither: the PR body
   names that as untested (an older desktop Safari with scrollbars always
   shown), unless the fallback above was built, which covers it

   → verify: `bash scripts/e2e.sh e2e/client-cleanup.test.ts` is green in
   both projects (`webkit-iphone-15`, `chromium-pixel-7`). Before the
   commit, two red runs of the two tests (`-g "server unreachable|failed
   sign-out"`), each quoted in the PR body and each undone with `git
   checkout HEAD -- <file>`: with `settings-entry.tsx` from `origin/main`
   (the bar), "server unreachable" fails on the `elementFromPoint` check
   or the box check; with the ref removed from the `<p>` in
   `settings-page.tsx`, "server unreachable" fails on line 175 and
   "failed sign-out" fails in its first step on the new `toBeInViewport`
   line. If a test is green in the second run, the line fits above the
   fold without the scroll on that path at this size: say so in the PR
   body with the message's measured box, and keep the scroll (case (d)
   of step 1 is its proof).

4. The four tightenings. In the worktree: `git apply --check
   <main checkout>/.claude/review-assets/34-client-cleanup/notes-after-merge.patch`
   (it applied cleanly to main at `e86c999`, the first hunk 5 lines
   lower), then `git apply`. What each one tightens:
   - `e2e/client-cleanup.test.ts`, the stale-tab delete test (line 141):
     `expect(page.getByRole("heading", { name: "Tere tagasi!"
     })).toBeVisible()` in front of the existing `"Tere!"` `toBeHidden`.
     Hidden alone also passes on a blank or broken page; the new line
     proves the reload landed on the other user's home.
   - `src/app/settings/settings-entry.log-out-reload.test.tsx`, "keeps
     the guard until the session check answers, then releases it" (line
     87): the message check becomes `expectNotCleared(m)`, which asserts
     the same message and also that `clearLocalData` and
     `location.replace` were never called. The two imports that line
     used go.
   - `src/client/local-data.log-out.test.ts` (lines 162 and 175): the
     literal `201` becomes `MAX_EVENTS_PER_BATCH + 1`, imported from
     `@/contracts/api`, so both cases still need a second batch if the
     batch size changes.
   - `src/client/queue.test.ts`, "drives a live engine to retrying…"
     (line 166, and after the flush at line 180): the `console.warn` spy
     is kept in a variable and an assertion on it follows the flush. The
     test silenced the warning without proving the failure path
     (`src/client/sync.ts:286`) ran. The patch writes
     `expect(warn).toHaveBeenCalled()`, which any warning satisfies
     (`sync.ts:241` can warn on the deleted queue too); write the stronger
     `expect(warn).toHaveBeenCalledWith("Event sync failed, will retry",
     expect.anything())` instead.

   A hunk that no longer applies (step 3 edits the same e2e file, far
   from line 141) is made by hand: the same assertion, at the same
   place, in the same test. A tightening that turns a test red is never
   dropped or weakened: read why, and if the code is wrong or the
   expected value is a product question, `/escalate` → verify: `pnpm
   exec vitest run src/client/queue.test.ts
   src/client/local-data.log-out.test.ts
   src/app/settings/settings-entry.log-out-reload.test.tsx` is green
   (34 tests on main with the patch applied); `grep -c "201"
   src/client/local-data.log-out.test.ts` prints 0 (2 on main); `grep
   -cF 'toHaveBeenCalledWith("Event sync failed, will retry"'
   src/client/queue.test.ts` prints 1, `grep -cF "expectNotCleared(m)"
   src/app/settings/settings-entry.log-out-reload.test.tsx` prints 1 and
   `grep -c "Tere tagasi" e2e/client-cleanup.test.ts` prints 1 (each 0
   on main); `bash scripts/e2e.sh e2e/client-cleanup.test.ts -g "stale
   tab"` is green in both projects. The three vitest files were run with
   the patch on main at `e86c999` when this plan was written, and
   `queue.test.ts` again with the stronger matcher; the e2e line was not.

## Finish (adds to implement-plan)

Screenshots (Finish 3), at 375 × 812, from `pnpm build && pnpm start`,
into `<main checkout>/.claude/review-assets/40-settings-offline-line/`:
`log-out-line-light.png` and `log-out-line-dark.png` (a saved account,
`**/api/auth/sign-out` aborted with `page.route`, the page at the top,
then one tap on Log out: the viewport as it is after the tap, not a
full-page shot, so the design lens sees what the learner sees), and
`settings-light.png` and `settings-dark.png` (the same account before
the tap, to show nothing else moved). The review runs four lenses, the
design lens included.

## Done when

- At 375 × 812, after a failed log out from the top of the page, the Log
  out row and the whole message are in view, the message is under the
  row inside the Account panel and nothing covers the row (step 3, both
  projects).
- The same size, after "Log out anyway" with a failed sign-out: the whole
  message is in view once the dialog is gone (step 3, both projects).
- The message is a `role="alert"` paragraph with the delete dialog's
  classes, and axe finds nothing serious on Settings with it showing.
- `src/app/settings/settings-entry.tsx` has no bar: step 2's grep prints
  0.
- The four tightenings are in, none weakened (step 4's greps).
- `git diff --stat origin/main...HEAD -- . ':!docs'` lists only the eight
  files under "Owns".
- The four screenshots exist and their paths are in the PR body.
- `bash scripts/ci-local.sh` is green.
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`, which also runs the full e2e suite through
  `bash scripts/e2e.sh`).
- The four-lens review has no blocking findings.

## Commits

1. `feat(ui): settings page shows a log out error under the Log out row`
2. `fix(app): log out's connection message sits under the row, the bottom bar goes`
3. `test(app): e2e pins the log out message's place at 375 x 812`
4. `test(client): four tightenings from plan 34's review`

PR title: `fix(ui): log out's connection message sits under the Log out row`.
