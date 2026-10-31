# 67 fast-navigation

Wave 19 · depends on 65 · lane `client` · branch `pr/67-fast-navigation` · coder `opus`

## Goal

Bjarne's decision of 2026-10-31 (blocked.md "review-2026-10-31"): tapping
Progress or Settings shows the screen at once, without a loading screen,
and moving between learner screens feels fluent.

Root cause, from the 2026-10-31 review:

1. Every link between learner screens is a plain `<a href>`
   (`src/components/home/home-app-bar.tsx:35-46`, `progress-top-bar.tsx`,
   `settings-top-bar.tsx`, `settings-tap-row.tsx`, `progress-page.tsx`,
   `lesson-list.tsx`, `unit-row.tsx`, `unit-test-row.tsx`,
   `src/app/lesson/lesson-bar.tsx`). Next 16 does a full page load for
   those, so every tap starts the app from nothing.
2. Each screen then waits for two round trips in a row before it draws:
   the session check (`src/app/_learner/learner.tsx`, Better Auth
   `useSession`, no cookie cache), then `useProgress`
   (`src/client/use-progress.ts`), which fetches `/api/events` and replays
   the whole log. `isLoaded` is false until both are done.
3. Nothing survives a screen change: each route mounts its own `Learner`
   and `useProgress` starts from `emptyState`.

The page shells are already prerendered and fast (plan 56); the wait is
all on the client.

The fix, two parts:

- **Client navigation.** Every in-app link between learner screens
  becomes `next/link`. Presentational components that must stay free of
  Next imports take the link component as a prop or get it from one small
  shared wrapper; follow what `src/components/footer/footer-links.tsx`
  already does.
- **Progress kept in memory across screens.** A module-level store in
  `src/client/` keeps, per user id, the last replayed state, the known
  events and the running sync engine for as long as the tab lives. A
  `useProgress` that mounts for the same user starts from that state with
  `isLoaded` true and refreshes from `/api/events` in the background,
  exactly as a load does today; a different user id starts empty. The
  store lives in memory only: nothing new is written to IndexedDB, so
  A11's outbox-only model is unchanged. Log-out and account deletion
  clear it (they already reload the page; check, and clear it explicitly
  if not).
- **Session.** With client navigation, Better Auth's session atom keeps
  its answer between screens, so `Learner` should not show the skeleton
  again. Confirm it; if it does refetch and wait, keep the last answer for
  the same tab while the new check runs.

If the in-memory store can't give an instant Progress screen (for example
because the sync engine can't be shared between two mounts), stop and
`/escalate` with the measured result instead of moving routes into a
shared layout.

Not part of this plan: a progress snapshot in IndexedDB for a cold start,
Better Auth's `cookieCache` (it would delay a ban), a route group or
layout move, copy, the admin, the skeleton's 300 ms delay.

## Owns

- `src/client/use-progress.ts`, a new `src/client/progress-store.ts`, and
  their tests.
- `src/app/_learner/learner.tsx` and its tests.
- The link sites listed in the Goal, and their tests.
- `src/app/settings/settings-entry.tsx` only for its links and session
  wait, and its tests.
- `src/components/save-progress/use-delete-account.ts` and
  `src/components/save-progress/auth-actions.ts` only to clear the store,
  if needed.
- A new `e2e/navigation.test.ts`; existing e2e tests only where they wait
  for a full page load.
- Off limits: `src/contracts/**`, `src/domain/**`, `src/server/**`,
  `src/client/sync.ts` and `src/client/queue.ts` (read only), `src/app/admin/**`,
  everything else.

## Read first

- `node_modules/next/dist/docs/01-app/01-getting-started/04-linking-and-navigating.md`
  and the `<Link>` reference (prefetching, client router cache).
- `docs/plans/30-loading-hang.md`, `docs/plans/56-page-cache.md`.
- `docs/decisions.md` A11 (outbox only on the device).
- `src/client/use-progress.ts`, `src/client/sync.ts`,
  `src/app/_learner/learner.tsx`, `src/app/settings/settings-entry.tsx`.
- `.claude/rules/` for the paths above.

## Steps

1. Links. Replace the `<a href>` links between learner screens with
   `next/link`. External, `mailto:` and download links stay `<a>`.
   → verify: `grep -rn '<a ' src/components src/app` shows only external
   or download links (list them in the PR body); unit tests green.

2. The store. Extract the per-user state, known events and sync engine
   into `progress-store.ts`; `useProgress` reads from it and refreshes in
   the background. → verify: unit tests: a second mount for the same user
   is loaded on its first render with the first mount's state; it still
   fetches once in the background and applies new server events; a
   different user id starts empty; recording on one mount shows on the
   next; one sync engine per user, not one per mount.

3. Session and the skeleton. `Learner` shows no skeleton on a client
   navigation for a known user. Clear the store on log-out and delete.
   → verify: unit tests for `Learner` with a known session; the
   delete-account and log-out tests show the store empty afterwards.

4. End to end. → verify: `e2e/navigation.test.ts`: from home, tap
   Progress, then Settings, then back to Today; each screen's heading is
   visible without the loading skeleton ever appearing, the page is not
   reloaded (a `window` marker set on home survives), and `/api/events`
   is requested at most once per screen change in the background.
   `bash scripts/e2e.sh` green; the full suite too.

5. Measure. → verify: the PR body has, for home → Progress and home →
   Settings on the OpenNext preview with Chrome's mobile throttling ("Fast
   4G"), the time until the heading shows before and after.

## Commits

1. `perf(ui): links between learner screens navigate on the client`
2. `perf(client): progress stays in memory across screens`
3. `perf(app): no loading screen on a screen change`
4. `test(test): screen changes without a reload or a skeleton`

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint` and `pnpm knip`
are clean, screenshots of home, Progress and Settings at 375 × 812 are in
`.claude/review-assets/67-fast-navigation/`, and the head commit carries
`local-gate`.
