# Proposal: fewer GitHub Actions minutes, same quality bar

Written by a research worker on 2026-10-02 at Bjarne's request, after the
account's included Actions minutes ran out. Nothing was changed and no test
suite was run for it, so local run times are estimates. Every number is
marked (measured) or (estimated). "Billed minutes" is the worker's own count
from `gh` (each job rounded up to a whole minute, as GitHub bills); GitHub's
meter is the authority. Input for a plan file, not a decision. Bjarne's
decisions on it are in `docs/plans/blocked.md`.

## Diagnosis

From 1 October 00:00 UTC to the first refused job (2 October 07:22 UTC) the
repo used about 2,060 billed minutes in 152 workflow runs and 255 jobs
(measured), against 2,000 included on GitHub Free. The 2,000 mark was
crossed around 02:00 UTC on 2 October (measured). The jump came with plan 18:
the `e2e` job first ran on 1 October, and from then on every run cost two
jobs.

Where the minutes went (measured):

- Docs-only PRs and their merges: 830 minutes, 40%.
- Content-only PRs and their merges: 468 minutes, 23%.
- Code PRs and their merges: 730 minutes, 35%.
- Runs on push to main, which repeat what the PR just ran: 612 minutes, 30%
  of the total.
- Cancelled jobs still cost 193 minutes, failed jobs 30.
- A PR triggered 2.4 runs on average; docs PRs 3.1; one docs PR (#82) 11.
- About 45 minutes per merged PR on 1 October; a night of 20 PRs is about
  900 minutes.

Inside a job (October, successful jobs, measured):

- `ci`: median 8.1 minutes. Unit tests with coverage 186 s, integration
  tests 76 s, eslint 58 s, next build 48 s, OpenNext build 25 s, install
  18 s, setup about 30 s.
- `e2e`: median 7.8 minutes, mean 8.6. The Playwright step is 346 s (it
  migrates, builds the Worker and runs both phone projects). Browser install
  is 64 s median, with one 1,006 s outlier.

What hosted CI caught in October that the local run had missed (measured,
46 merged PRs): one unit test failure on a content PR (#117) and two
PR-title lint failures (#99, #106). The other failures were plan 18 bringing
up e2e itself (#83) and the two jobs refused for billing (#120). The hosted
run is almost always a second copy of a run that already passed on the Mac.
Note from the orchestrator: #117's failure was the proof-of-work timing
flake that only showed on the slower hosted runner (fixed by #118), so it
is an example of a Linux-runner-only failure, not of a skipped local run.
Either way it shows content PRs can't skip the unit tests.

## What the research says

- Linux 2-core is $0.006 per minute, each job rounded up to a whole minute.
  Free has 2,000 minutes a month, Pro 3,000. Public repos and self-hosted
  runners are free. Without a payment method, usage is blocked at the quota.
- `paths` and `paths-ignore` skip the whole workflow, so no `ci` check
  exists and `merge-when-green.sh` would wait and refuse. Skipping has to
  happen inside the job, or the script has to change.
- `concurrency` with `cancel-in-progress` is already on; a cancelled job is
  still billed for the time it ran.
- Sharding shortens the wall clock and raises the bill. Not useful here.
- Playwright `--only-changed` follows imports of test files; the e2e tests
  drive a built server and import no app code, so it selects nothing useful
  as a gate.
- Vitest `--changed` / `related` follow imports; lefthook already runs
  `vitest related` on commit. Not a replacement for the full unit run,
  because the 90% coverage floor on `src/domain` needs the whole run.
- Playwright's docs advise against caching browsers.
- Merge queue is not available for a repo owned by a personal account
  (secondary sources).
- Service containers need a Linux runner with Docker; they do not work on a
  macOS self-hosted runner.

## Options

A night is 20 PRs: 10 code, 7 docs, 3 content (the October mix).

1. **Trim the hosted pipeline.** Docs-only PRs run only PR title lint,
   gitleaks and prettier; content-only PRs skip Playwright on the PR; runs
   on main stay. About 640 minutes a night instead of 900 (estimated). One
   file, low risk, but 2,000 minutes would last about three nights.
2. **The local run is the merge gate, with proof; GitHub runs the full
   suite before every release (recommended).** A script runs the same steps
   as today's `ci` job plus gitleaks plus the full Playwright suite on the
   Mac and, only if all are green on a clean, pushed tree, writes a commit
   status `local-gate` on that exact commit. `merge-when-green.sh` merges on
   that status. The hosted workflow runs on demand only: `release.sh` starts
   it for the commit to be released and moves `production` only if `ci` and
   `e2e` are green there (A16 keeps its meaning). Optionally the orchestrator
   starts it once at the end of a night. 0 minutes per PR, about 17 per
   release or end-of-night run (measured job averages); a month with 15 work
   nights and 10 releases is about 430 minutes (estimated).
   Lost: the per-PR second opinion from a clean Linux machine. A
   Linux-only problem, or two PRs that are each green alone and break
   together, is found at the release or end-of-night run, not on the PR.
3. **A self-hosted runner on the Mac.** GitHub still starts both jobs on
   every PR, but they run on the Mac; 0 billed minutes. The `services:
   postgres` blocks must go (Linux only), the jobs use the local Docker
   Postgres. The Mac must be on and awake, one job runs at a time (about 100
   queued jobs on a 20 PR night, beside four leads), state persists between
   jobs, and there is no Linux run anywhere. Most effort.

## What must stay true with option 2

1. The local run is proven, not claimed: only the script writes
   `local-gate`, only after every step passed, only for a clean and pushed
   tree, only on the exact commit it tested.
2. Agents can't write the status by hand: `.claude/hooks/bash-guard.mjs`
   denies direct calls to the commit status API.
3. `merge-when-green.sh` checks the status on the PR's current head commit.
4. The e2e run in the script never reuses a server from another worktree
   and never runs twice at once on the machine (`playwright.config.ts` fixes
   port 8799 and reuses a running server outside CI).
5. Nothing reaches production without green `ci` and `e2e` from GitHub's
   runner on that exact commit; `release.sh` enforces it.
6. A red release run or end-of-night run means main is broken and gets
   fixed before more merges.
7. Docs-only means only `docs/**` and `*.md` files. Everything else,
   content and audio included, gets the full run.

## Exact changes for option 2 (input for the plan file)

1. `.github/workflows/ci.yml`: replace the `pull_request` and `push:
   branches: [main]` triggers with `workflow_dispatch`; drop or keep-guarded
   the `commitlint (PR title)` step (it never runs on a dispatch); change
   the concurrency group to the commit (`ci-${{ github.sha }}`); update the
   header comment; jobs and steps stay. Verify: `gh workflow run ci.yml
   --ref main` starts both jobs and the check runs `ci` and `e2e` appear on
   the main tip.
2. New `scripts/local-gate.sh` (name is a suggestion): refuse a dirty tree
   or a HEAD that is not the pushed branch tip; classify the diff against
   `origin/main` (docs-only, or everything else); docs-only runs `pnpm
   format:check` and gitleaks; everything else runs `bash
   scripts/ci-local.sh`, gitleaks, then `pnpm exec playwright test` under a
   machine-wide lock (a lock directory, macOS has no `flock`) without
   reusing a server; on green write the status (`state=success`,
   `context=local-gate`, description with class and duration); on red write
   nothing and exit non-zero. Verify: a green run shows `local-gate` in `gh
   pr checks <n>`, a dirty tree is refused, a second commit shows no status.
   Check first that `gh pr checks --json name,bucket` lists commit statuses
   next to check runs (expected, not tested).
3. `playwright.config.ts`: make "do not reuse a server" selectable without
   setting `CI`, or confirm `CI=1` works locally with `.env.local` (not
   verified). A per-worktree port would also end the 8799 clash.
4. `scripts/merge-when-green.sh`: require `local-gate` to pass on the PR's
   head commit instead of `ci`; add the PR title check (`gh pr view <n>
   --json title --jq .title | pnpm exec commitlint`); keep "nothing else
   failed or pending" and the `review:blocking` rule; shorten the wait (a
   missing status means "not proven", not "still running"); update the
   header comment.
5. `scripts/release.sh`: if the commit has no green `ci` and `e2e` check
   runs, start the workflow for it and wait, then apply the existing check
   unchanged. `gh workflow run --ref` takes a branch or tag, not a commit:
   for an older commit the script needs a temporary branch or tag. Plan 38
   also edits this file: sequence the two.
6. `.claude/hooks/bash-guard.mjs`: deny direct calls to the commit statuses
   API; decide who may run `gh workflow run`.
7. Skills: `implement-plan` (Finish steps 2 and 5: push, run the gate
   script, drop the CI watch), `address-review` (same), `orchestrate` (step
   6: "CI red" becomes "local-gate missing or red"; the optional
   end-of-night hosted run), `content-stage` (check for the same wording),
   `review-pr` unchanged.
8. Docs: `docs/decisions.md` rows B5 and A16 reworded plus a new row
   (Bjarne approves the wording); `CLAUDE.md` Commands; `.claude/rules/tests.md`
   and the header comment in `lefthook.yml` ("CI runs the full set");
   `docs/plans/README.md` where it describes the gates.

Small extra, not needed for the saving: `pnpm build` followed by `pnpm
build:worker` may build Next twice; OpenNext has a `skipNextBuild` option
(unverified).

## Bootstrapping (orchestrator's note)

The PR that lands option 2 can't pass the old gate, because hosted jobs
don't start while the quota is used up, and `merge-when-green.sh` needs a
green hosted `ci`. The same holds for plan 37's PR #120. Either hosted
minutes come back first (Pro, a small budget, or the student benefit), or
Bjarne merges those PRs by hand after a proven local run.

## Sources

- https://docs.github.com/en/billing/concepts/product-billing/github-actions
- https://docs.github.com/en/billing/reference/actions-runner-pricing
- https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- https://docs.github.com/en/actions/tutorials/use-containerized-services/use-docker-service-containers
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- https://docs.github.com/en/actions/reference/security/secure-use
- https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- https://playwright.dev/docs/ci
- https://playwright.dev/docs/test-cli
- https://vitest.dev/guide/cli
