# 71 home-sheet-closes

Wave 21 · depends on 67, 69 · lane `client` · branch `pr/71-home-sheet-closes` · coder `opus`

## Goal

Bjarne's decision of 2026-11-01 (option A after the failed release check):
find why home redraws itself right after a guest saves to an account, fix
it, and get the hosted `e2e` check green again so `scripts/release.sh` can
ship 65 to 70.

The release check on `b4c8197` (run 41301581967) failed one test:
`e2e/delete-account.test.ts:130`, "deleting a saved account removes every
row about it and returns to the first visit". It failed every try on
WebKit and twice of three on Chromium; the last hosted run before plans
67 and 69 (`4800a07`) was green, and every local gate passed it. The test
saves a guest with a code, lands on home ("Tere tagasi!"), opens "Report a
mistake" and clicks "App bug". Playwright's call log says the button was
"detached from the DOM", and the page snapshot at the timeout shows home
with the dialog gone: something remounts home (or the sheet's parent)
shortly after the save, which closes an open sheet. A learner who saves
and then opens a sheet on home would see it close by itself.

Suspects, unconfirmed: plan 67's in-memory progress store
(`src/client/progress-store.ts`, `use-progress.ts`, the `Learner` session
wait) when the user id changes from the guest to the account, and plan
69's sync-halted line (`src/components/home/sync-halted-line.tsx`, passed
from `home-entry.tsx`), which could appear when the guest's engine gets a
409 or 401 after the save (the case in blocked.md "69 letters-and-sync-line
guest halted").

The fix keeps every decision of 67 and 69: client navigation, the store,
the line for accounts only. If the only fix found reverses one of them,
stop and `/escalate` with the evidence.

Not part of this plan: the test's own steps beyond a wait the fix makes
right, other flaky tests, copy.

## Owns

- `src/client/use-progress.ts`, `src/client/progress-store.ts` and their
  tests.
- `src/app/_learner/learner.tsx`, `src/app/_learner/home-entry.tsx` and
  their tests.
- `src/components/home/home.tsx`, `src/components/home/sync-halted-line.tsx`
  and their tests.
- `src/components/save-progress/save-progress-with-auth.tsx` and its test,
  only if the post-save step is the cause.
- `e2e/delete-account.test.ts`, and one new e2e test that pins the fix.
- Off limits: `src/contracts/**`, `src/domain/**`, `src/server/**`,
  `src/client/sync.ts` and `src/client/queue.ts` (read only),
  everything else.

## Read first

- `docs/plans/67-fast-navigation.md`, `docs/plans/69-letters-and-sync-line.md`.
- blocked.md "69 letters-and-sync-line guest halted".
- The hosted run's Playwright artifact: `gh run download 41301581967 -n
  playwright` (traces and page snapshots of the failing test).

## Steps

1. Cause. Reproduce the remount locally (WebKit, `bash scripts/e2e.sh`
   with `--repeat-each`, or CPU throttling) and name the component that
   remounts and why. → verify: a failing run or a trace that shows the
   remount, quoted in the PR body with the cause in one paragraph.

2. Fix and a test that pins it. → verify: a unit or e2e test that fails
   before the fix and passes after; `e2e/delete-account.test.ts` passes
   20 runs in a row on WebKit and Chromium through `bash scripts/e2e.sh`.

3. Hosted check. → verify: from the main checkout, the orchestrator runs
   `gh workflow run ci.yml --ref pr/71-home-sheet-closes`; `ci` and `e2e`
   green on the head.

## Commits

1. `fix(client): home keeps an open sheet after saving progress`

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint` and `pnpm knip`
are clean, the head commit carries `local-gate`, and the hosted `ci` and
`e2e` runs on the head are green.
