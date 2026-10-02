# 39 ci-local-gate

Wave 8 · depends on 37 (merged) · lane `tooling` · branch `pr/39-ci-local-gate` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/39-ci-local-gate` writes the scripts, their tests, the workflow, the
guard, the skills and the three rows of `docs/decisions.md`; its verifies
(test output, command output, the refusals quoted) go in that PR's body.

## Goal

A PR merges on a local run that is proven, and GitHub's runners are used
only before a release. The account used about 2,060 billed Actions minutes
in the first two days of October, almost all of them for a second copy of a
run that had already passed on the Mac
(`docs/plans/runs/2026-10-02-ci-proposal.md`). After this plan a PR costs
no hosted minutes and a release costs about 17.

Decided by Bjarne on 2026-10-02 (blocked.md "orchestrator CI minutes and
the merge gate"); nothing in this list is reopened:

- The local run is the merge gate, with proof. `scripts/local-gate.sh` runs
  `scripts/ci-local.sh`, gitleaks and the full Playwright suite and writes
  the commit status `local-gate` only for a clean, pushed tree, on the exact
  commit it tested. A change to only `docs/**` and `*.md` runs the format
  check and gitleaks; everything else, content and audio included, runs
  everything.
- `scripts/merge-when-green.sh` merges on `local-gate` on the PR's head
  commit, plus the PR title lint and no `review:blocking` label.
- The hosted workflow runs on demand only (`workflow_dispatch`).
  `scripts/release.sh` starts it for the commit to release and moves
  `production` only on green `ci` and `e2e` there. No hosted run at the end
  of a night.
- The hosted workflow also learns the change classes (docs-only: lint
  checks only; content-only: no e2e on a pull request; an on-demand run
  always runs everything), with the pull request and push triggers off.
- `.claude/hooks/bash-guard.mjs` denies hand-written commit statuses.
  Leads (every session on a `pr/` branch) can't start the hosted workflow;
  the main checkout can, for `release.sh` and for the orchestrator's
  dispatches this plan names (Bjarne, 2026-10-02).
- The e2e run never reuses another worktree's server and never runs twice
  at once on the machine: a machine-wide lock and a per-worktree preview
  port.
- No rebase-before-merge rule. The orchestrator runs the full local gate
  once on `main`'s tip at the end of a run instead.

What the proof is for: a run that was claimed but not made, made on another
commit, or made on a tree with uncommitted changes. It is not a defence
against an agent that sets out to forge it: the `gh` token every session
holds can write a status, and a script other than `local-gate.sh` could
call the API. The guard closes the direct call, the clean-tree rule means a
changed gate script shows in the PR diff, and the review reads that diff.

Plan 38 (post-deploy-check) also edits `scripts/release.sh` and
`scripts/release.test.ts`. It runs after this plan and reads both as this
plan leaves them.

## Owns

- `scripts/change-class.sh` and `scripts/change-class.test.ts` (new).
- `scripts/e2e.sh` and `scripts/e2e.test.ts` (new).
- `scripts/local-gate.sh` and `scripts/local-gate.test.ts` (new).
- `scripts/merge-when-green.sh` and `scripts/merge-when-green.test.ts`
  (the test is new).
- `scripts/release.sh` (the check-run block and what step 7 adds in front
  of it; the fast-forward logic and the prompt stay) and
  `scripts/release.test.ts` (new).
- `scripts/ci-local.sh` (the header comment, and the flag that forbids
  focused tests on its two vitest steps).
- `scripts/bash-guard.test.ts` (new).
- `.github/workflows/ci.yml`.
- `playwright.config.ts` (the port, the web server command's first part,
  `reuseExistingServer` and the comments on them).
- `.claude/hooks/bash-guard.mjs`.
- `.claude/skills/implement-plan/SKILL.md`,
  `.claude/skills/address-review/SKILL.md`,
  `.claude/skills/orchestrate/SKILL.md`.
- `CLAUDE.md` (the Commands block), `.claude/rules/tests.md`,
  `lefthook.yml` (the header comment only), `docs/plans/README.md` (the
  "Every step has a verify" bullet), `docs/plans/kickoff.md` (the "CI
  green" line), `docs/decisions.md` (rows B5 and A16 and the new row B10).
- `knip.json` (only an entry that a new file of this plan needs).

## Off limits

- `src/**`, `e2e/**`, `content/**`, `drizzle/**`, `package.json`,
  `pnpm-lock.yaml`, `vitest.config.ts`, `.claude/settings.json`,
  `docker-compose.yml`, `scripts/dev-db.sh`, `wrangler.jsonc`,
  `.prettierignore`.
- `.claude/hooks/lib.mjs`, `.claude/hooks/ownership.mjs` and
  `.claude/skills/content-stage/SKILL.md` belong to plan 43
  (harness-chores, whose plan file follows in the same run). The
  content-stage skill finishes "like `/implement-plan`" and names no CI
  step, so it needs no change here. `.claude/skills/review-pr/SKILL.md`
  stays as it is.
- No new dependency. `gitleaks`, `gh`, `jq` and `git` are already on the
  machine and used by the repo.
- The lead never runs `scripts/release.sh`, never dispatches the hosted
  workflow and never merges.

## Read first

- `docs/plans/runs/2026-10-02-ci-proposal.md` ("What must stay true with
  option 2" and "Exact changes for option 2") and blocked.md "orchestrator
  CI minutes and the merge gate".
- `scripts/merge-when-green.sh`, `scripts/release.sh`, `scripts/ci-local.sh`,
  `.github/workflows/ci.yml`, `playwright.config.ts`,
  `.claude/hooks/bash-guard.mjs`.
- `scripts/dev-down.test.ts`: how the repo tests a shell script (a temp
  dir, stub commands in front of `PATH`, recorded calls).
- `docs/plans/38-post-deploy-check.md`, "Owns" and step 2: what the next
  plan does to `release.sh`.
- GitHub's current docs for commit statuses
  (`POST /repos/{owner}/{repo}/statuses/{sha}`), for `workflow_dispatch`,
  for check runs and for `gh workflow run`; Playwright's docs for
  `webServer` (`reuseExistingServer`) and `--forbid-only`; vitest's docs
  for `allowOnly`.

## Rules for every script of this plan

- `set -euo pipefail`, and nothing bash 3.2 lacks (`mapfile`, associative
  arrays, `${var,,}`): macOS's `/bin/bash` is 3.2 and the hosted runner's
  is 5.
- Reasons and refusals go to stderr and exit non-zero, in the wording
  style of `merge-when-green.sh` ("PR #n not merged: …").
- Tests follow `scripts/dev-down.test.ts`, with one difference: the script
  under test runs in a temp git repository (`git init`, where the step
  says so with a bare `origin`), never with the real checkout as its
  working directory, so no test touches the real lock, the real remote or
  the real branches. `gh`, `pnpm`, `gitleaks` and `curl` are stubs in
  front of `PATH` that record their arguments and answer from files. No
  test talks to GitHub or veidi.app, starts a browser or builds the app.
- Changed paths are always read with `git -c core.quotePath=false diff
  --no-renames --name-only`, so a rename counts as its old and its new
  path and a non-ASCII path is not quoted.

## Steps

1. Change classes. `scripts/change-class.sh` reads changed paths from
   stdin, one per line, and prints exactly one word. `docs`: there is at
   least one path and every path starts with `docs/` or ends in `.md`.
   `content`: not `docs`, and every path starts with `content/`,
   `public/audio/` or `src/generated/`, or would count for `docs`. `full`:
   everything else, and an empty input. It takes no arguments and reads no
   git state, so the local gate, the merge script and the hosted workflow
   share it → verify: `scripts/change-class.test.ts` covers: only
   `docs/plans/x.md` → `docs`; `docs/design/mockups/round-5.html` alone →
   `docs` (the prefix alone is enough); `CLAUDE.md` and
   `.claude/skills/x/SKILL.md` → `docs`; `content/validation.md` alone →
   `docs`; `content/unit-01.json` with `public/audio/a.mp3`,
   `src/generated/content.ts` and `docs/a.html` → `content`; one
   `src/domain/srs.ts` among docs paths → `full`; `docs.ts`,
   `mydocs/a.txt` and `content.json`, each alone → `full` (prefix and
   suffix are matched as written, not as substrings); empty input →
   `full`; `src/a b.md` alone → `docs` (a line is one path; split at the
   space it would be `full`); `public/audio/õun.mp3` alone → `content`.

2. The e2e wrapper and the port. `scripts/e2e.sh [playwright arguments]`:
   - takes a machine-wide lock before anything else: the directory
     `e2e.lock` inside the repository's common git directory (`git
     rev-parse --path-format=absolute --git-common-dir`, the same for every
     worktree), created with `mkdir`, holding the wrapper's pid and its
     worktree path. If it exists and its pid is alive, or it holds no pid
     and is younger than 10 seconds (a wrapper between `mkdir` and writing
     its pid), the lock is held: the wrapper prints once who holds it and
     polls every 2 seconds. Otherwise the lock is stale (a dead pid, or no
     pid after 10 seconds). Looking at a stale lock and removing it happen
     under a second, short-lived `mkdir` mutex (`e2e.lock.takeover`,
     removed right after), and the pid is read again inside it, so two
     waiters can never both act on the same dead pid and remove a lock
     that a third has just taken. After `E2E_LOCK_TIMEOUT` seconds
     (default 2700) the wrapper gives up, exits non-zero and names the
     holder and the lock directory. The wrapper runs Playwright as a
     background child and waits for it; on every exit, a signal included,
     it first ends that child and waits for it, then removes the lock, and
     only the wrapper that holds the lock removes it;
   - exports `E2E_PORT`: 8800 plus (the `cksum` of the worktree's absolute
     top-level path, modulo 400), so 8800 to 9199, clear of wrangler's
     inspector port 9229 and Playwright's report port 9323. Two worktrees
     can land on the same port; the lock keeps them from listening at the
     same time;
   - runs `pnpm exec playwright test "$@"` (the child above) and exits
     with its exit code.

   `playwright.config.ts`: the port is 8799 when `CI` is set (the hosted
   job), else `E2E_PORT`. The config never throws for a missing port,
   because knip and `--list` load it without the wrapper; instead the web
   server command starts with a check that fails with "run e2e with bash
   scripts/e2e.sh" when neither `CI` nor `E2E_PORT` is set, before the
   build. `reuseExistingServer` is `false` always. `forbidOnly` and
   `retries` stay as they are → verify: `scripts/e2e.test.ts`, the
   wrapper run in temp repositories with a stub `pnpm`: the lock directory
   exists while the stub runs and is gone after it, also when the stub
   exits 1, and the wrapper's exit code is the stub's; when the wrapper
   gets SIGTERM while the stub sleeps, the stub's process is gone before
   the lock is, and both are gone when the wrapper has exited; a second wrapper started while
   the first holds the lock starts its stub only after the first stub
   ended (both stubs append `start` and `end` lines to one file, the test
   asserts their order); a lock whose pid is dead is taken over, and of
   two wrappers waiting on that dead lock the stubs still run one after
   the other; a fresh lock directory without a pid counts as held, and one
   whose modification time is 11 seconds back is taken over; with
   `E2E_LOCK_TIMEOUT=2` and a live holder the wrapper exits non-zero,
   names the holder and the lock directory, never calls `pnpm` and leaves
   the holder's lock in place; the stub sees `E2E_PORT` equal to 8800 plus the `cksum` of the
   temp repository's real path modulo 400 (computed in the test), and its
   arguments are passed through unchanged. In the worktree: `pnpm knip`
   passes without the wrapper; `pnpm exec playwright test` without the
   wrapper fails with the message before any build; `bash scripts/e2e.sh`
   runs the whole suite green, `grep -c "localhost:8799"
   .wrangler/e2e-server.log` prints 0 and the same grep for the worktree's
   own port prints at least 1; with something else listening on that port
   the wrapper's run fails instead of using it (output quoted).

3. The gate. `bash scripts/local-gate.sh`, run in a worktree, no
   arguments:
   - Refuses before running anything when `git status --porcelain` prints
     a line (an untracked file counts), or when HEAD is not pushed. After
     `git fetch origin`, pushed means one of two things. On a branch other
     than `main`: `origin/<branch>` exists and is the same commit as HEAD
     (a HEAD ahead of it, behind it or never pushed is refused). On `main`
     or with a detached HEAD ("on main" below): HEAD is the same commit as
     `origin/main`.
   - Class: on main always `full`. Otherwise the changed paths of
     `origin/main...HEAD` (read as under "Rules") through
     `change-class.sh`; `docs` stays `docs`, and `content` and `full` both
     run everything.
   - `docs` runs `pnpm format:check`, then gitleaks. Everything else runs
     `pnpm install --frozen-lockfile` (so a changed lockfile is tested
     with its own modules), `bash scripts/ci-local.sh`, gitleaks, then
     `bash scripts/e2e.sh --forbid-only`. Gitleaks is `gitleaks git
     --redact --no-banner`, with `--log-opts="origin/main..HEAD"` on a
     branch and the whole history on main. The first red step ends the
     run: nothing after it runs, no status is written, the exit code is
     non-zero. A red gitleaks step also says that the commit is already on
     GitHub and the secret must be rotated, not only removed.
   - `scripts/ci-local.sh` passes `--allowOnly=false` to its two vitest
     steps (the unit and UI run, and `pnpm test:int`), so a focused test
     left in a file turns the run red as it does on the hosted runner,
     where `CI` is set.
   - After the last step it checks again that the tree is clean and that
     HEAD and the remote ref it compared with (`origin/<branch>`, or
     `origin/main` on main) are still the commit it started on; if not, it
     writes nothing, says why and exits non-zero.
   - Then it writes the status and prints the commit: `gh api -X POST
     "repos/{owner}/{repo}/statuses/<full sha>"` with `state=success`,
     `context=local-gate` and a description that starts with the class it
     ran (`docs` or `full`) followed by the duration. It never writes
     another state and never another context. If that call fails, the
     script exits non-zero.

   → verify: `scripts/local-gate.test.ts`, against a temp repository with a
   bare `origin`, stand-in `scripts/ci-local.sh` and `scripts/e2e.sh` that
   record their calls, and stubs for `gh`, `pnpm` and `gitleaks`:
   (a) a modified tracked file, and separately an untracked file: refused,
   no step ran, `gh` was not called; (b) a second commit that is not
   pushed, a branch that was never pushed, and an `origin/<branch>` that is
   ahead of HEAD: each refused the same way; (c) a diff of only
   `docs/a.md` and `README.md`: `pnpm format:check` and gitleaks ran,
   `pnpm install`, `ci-local.sh` and `e2e.sh` did not, the description
   starts with `docs`; (d) a diff with `content/unit-01.json` only, one
   with `src/x.ts`, and one that renames `src/x.ts` to `docs/x.md`: each
   ran `pnpm install --frozen-lockfile`, `ci-local.sh`, gitleaks, `e2e.sh
   --forbid-only` in that order, the description starts with `full`;
   (e) each of the four full-class steps red in turn, and in the docs
   class `format:check` red and gitleaks red: the later steps did not run,
   `gh` was not called, exit non-zero, and in both gitleaks-red cases
   stderr says to rotate the secret; (f) the one `gh` call is a POST to
   `repos/{owner}/{repo}/statuses/` plus the full 40-character HEAD sha
   with `state=success` and `context=local-gate`, and when the stub `gh`
   exits 1 the script exits non-zero; (g) a stand-in `ci-local.sh` that
   leaves an untracked file, one that makes a commit, and one that pushes
   a new commit to the branch on the bare `origin`: each no status, exit
   non-zero, the reason on stderr; (h) detached at `origin/main` with no
   diff, and on `main` at `origin/main`: the full run and a status on that
   commit; detached at another commit: refused; (i) gitleaks got
   `origin/main..HEAD` on a branch and no `--log-opts` on `main` and on a
   detached HEAD.
   For the focused-test flag: with a temporary `it.only` in
   `scripts/change-class.test.ts`, `pnpm exec vitest run --project unit
   --allowOnly=false scripts/change-class.test.ts` exits non-zero (output
   quoted, the edit reverted), and `grep -c -- "--allowOnly=false"
   scripts/ci-local.sh` prints 2.
   In the worktree, once the branch is pushed (Finish): the real runs of
   "Done when".

4. Merging. `scripts/merge-when-green.sh <pr>`, in this order, each
   refusal one line on stderr and exit 1, no polling and no waiting (a
   missing status means "not proven", not "still running"):
   - reads the PR's state, head commit, title and labels (`gh pr view`); a
     PR that is not open is refused;
   - the newest status with context `local-gate` on that head commit
     (`gh api "repos/{owner}/{repo}/commits/<sha>/statuses"`, filtered by
     context, statuses of other contexts ignored here) must be `success`;
     none there → "PR #n not merged: no local-gate on <short sha>. Run
     bash scripts/local-gate.sh in its worktree.";
   - that status's description must start with `full` or `docs`, anything
     else is refused ("local-gate on <short sha> names no class"). If it
     starts with `docs`, every file of the PR (`gh api
     "repos/{owner}/{repo}/pulls/<n>/files" --paginate`, which has no
     100-file limit; of each entry both `filename` and, when present,
     `previous_filename`) must classify as `docs` through
     `change-class.sh`; otherwise it names the first path that does not;
   - no other check or status on the PR is failed or pending (`gh pr checks
     --json name,bucket`, exit code ignored as today), so a hosted run that
     someone started and that is red or still running blocks the merge;
   - the title passes `pnpm exec commitlint` (title on stdin);
   - no `review:blocking` label;
   - `gh pr merge <pr> --squash --match-head-commit <sha>`, so a push
     between the check and the merge is refused by GitHub. Still no
     `--delete-branch`. If the merge call fails, the script exits non-zero
     and prints no "merged" line.

   The header comment says what the gate is now and drops "until the
   account has GitHub Pro" → verify: `scripts/merge-when-green.test.ts`
   with stub `gh` and `pnpm`; the stub answers the statuses call by the
   sha in its path, and every case asserts the recorded call names the
   head sha that `gh pr view` returned: no status → refused with the line
   above, `gh pr merge` not called; a `local-gate` success on an older
   commit of the PR and none on the head → refused; newest `local-gate`
   status `failure` after an older `success` → refused; a status of
   another context newest and `local-gate` success below it → merged; a
   description that starts with neither class → refused; a `docs` status
   with `src/x.ts` among the PR's files, with `content/unit-01.json`
   among them, and with a `docs/x.md` whose `previous_filename` is
   `src/x.ts` → each refused, names the path; the recorded
   `pulls/<n>/files` call carries `--paginate`; a `docs` status with only
   docs files → merged; a failed and, separately, a pending other check →
   refused; a title commitlint rejects → refused; the label → refused; a
   closed PR → refused; `gh pr merge` exiting 1 → exit non-zero, no
   "merged" line; everything in order → exactly one `gh pr merge <pr>
   --squash --match-head-commit <head sha>`, and no call has
   `--delete-branch`.

5. The hosted workflow, `.github/workflows/ci.yml`:
   - `on:` is `workflow_dispatch` only, with no inputs. The `pull_request`
     and `push` triggers go.
   - The concurrency group is the commit (`ci-${{ github.sha }}`).
   - Both jobs check out with `fetch-depth: 0` and get a class step right
     after checkout: on a `pull_request` event it pipes the changed paths
     of the PR, base to head through their merge base (`base...head`, as
     the local gate does; read as under "Rules"; the two
     shas come from `github.event.pull_request` through `env:`, never
     interpolated into the `run:` text) through `scripts/change-class.sh`;
     on every other event the class is `full`. An empty or failed class
     step counts as `full`: every later condition is written as "class is
     not `docs`" (or "is neither `docs` nor `content`"), never as "class is
     `full`". In the `ci` job a `docs` class runs install, the PR title
     lint, gitleaks and prettier and skips every later step; `content` and
     `full` run every step. In the `e2e` job `docs` and `content` skip
     every step after the class step; `full` runs them all. Steps are
     skipped with `if:` inside the job, so both check names always exist.
   - No input, variable, label or commit message can narrow a dispatch or
     push run: the class is read from `github.event_name` and the diff
     only. A release run is always a full run.
   - The header comment says the workflow runs on demand, who starts it
     (`scripts/release.sh`), that the classes apply only if the pull
     request trigger is switched back on, and that a docs-class pull
     request run would report green `ci` and `e2e` with their real steps
     skipped, which is safe for `release.sh` only because merges are
     squashes (a PR's head commit is never a commit of `main`). It also
     says what has to change before that trigger is switched back on: the
     class step must run `change-class.sh` from the base commit, not from
     the PR's own checkout, or a PR could edit the script and skip its own
     tests.

   → verify: `sed -n '/^on:/,/^concurrency:/p' .github/workflows/ci.yml`
   shows `workflow_dispatch` and no other trigger; `grep -nE '^ +(- name:|-
   run:|- uses:|if:)' .github/workflows/ci.yml` in the PR body shows every
   step of both jobs with its condition; `pnpm exec prettier --check
   .github/workflows/ci.yml` passes. The run itself is the orchestrator's:
   the dispatch on this branch in Finish must show both jobs green and
   `gh run view <id> --json jobs --jq '.jobs[].steps[] |
   select(.conclusion == "skipped") | .name'` printing exactly
   `commitlint (PR title)` and `upload report and logs` (the second has
   `if: failure()` and is skipped on every green run). The pull request
   path is not exercised by any run while the trigger is off; step 1's
   tests and the grep output are its proof, and the PR body says so.

6. The guard, `.claude/hooks/bash-guard.mjs`. The new rules look at every
   segment as the file splits them today and also split at newlines, and
   they match `gh` or `curl` anywhere in a segment, not only at its start
   (so `sha=…` on one line and `gh api` on the next, `GH_PAGER= gh api …`
   and `then gh api …` are all seen):
   - denied in every session: a segment with `gh api` or `curl` and
     `/statuses/` followed by any non-space character (the create
     endpoint, however the commit is written: hex, `$sha`, `$(git
     rev-parse HEAD)`; the two read endpoints end in `/statuses` and
     `/status` and stay allowed), and one that names `check-runs` together
     with a write (`-X` or `--method` POST or PATCH, `-f`, `-F`, `--field`,
     `--raw-field`, `--input`). Reason: "Only scripts/local-gate.sh writes
     the local-gate status (B10).";
   - denied in every session: `gh pr merge`, a `gh api` or `curl`
     segment whose path ends in `/merge`, and one that names
     `mergePullRequest` or `enablePullRequestAutoMerge` (the GraphQL
     route). Reason: "Only
     scripts/merge-when-green.sh merges a PR (B5)." The script's own `gh pr
     merge` is a child process the hook never sees;
   - denied when the session's branch is not `main` (every lead, and a
     detached HEAD): `gh workflow run`, `gh run rerun`, and a `gh api` or
     `curl` segment whose path ends in `/dispatches`, `/rerun` or
     `/rerun-failed-jobs`. Reason: "Only scripts/release.sh and the
     orchestrator start the hosted workflow (B10).". From the main checkout
     it stays allowed.

   → verify: `scripts/bash-guard.test.ts` runs the hook with hook input on
   stdin (`tool_input.command`, `cwd`) and reads its stdout; every denied
   case asserts the reason text of its own rule. Denied: `gh api -X POST
   repos/o/r/statuses/<sha> -f state=success -f context=local-gate`; the
   same without `-X`; with `"repos/{owner}/{repo}/statuses/$sha"`; with
   `statuses/$(git rev-parse HEAD)`; as the second line after `sha=$(git
   rev-parse HEAD)`; behind `cd x &&`; as `GH_PAGER= gh api …`; as `if true; then gh
   api …; fi`; `curl -X POST
   https://api.github.com/repos/o/r/statuses/<sha>`; `gh api
   repos/o/r/check-runs -f name=ci`, `gh api --method PATCH
   repos/o/r/check-runs/1 -f conclusion=success` and `gh api
   repos/o/r/check-runs --input body.json`; `gh pr merge 5 --squash`; `gh
   api -X PUT repos/o/r/pulls/5/merge`; `curl -X PUT
   https://api.github.com/repos/o/r/pulls/5/merge`; `gh api graphql` with
   a `mergePullRequest` mutation and with an `enablePullRequestAutoMerge`
   mutation; and, with `cwd` a temp repository on a
   `pr/` branch, `gh workflow run ci.yml --ref main`, `gh run rerun 1`, `gh
   api -X POST repos/o/r/actions/workflows/ci.yml/dispatches`, `gh api -X
   POST repos/o/r/actions/runs/1/rerun` and `…/rerun-failed-jobs`, and `curl -X
   POST https://api.github.com/repos/o/r/actions/workflows/ci.yml/dispatches`;
   `gh workflow run ci.yml --ref main` with `cwd` a temp repository on a
   detached HEAD. Allowed (no output): `gh api
   repos/o/r/commits/<sha>/statuses`, `gh api
   repos/o/r/commits/<sha>/status`, `gh api
   repos/o/r/commits/<sha>/check-runs`, `gh pr checks 5`, `gh pr view 5`,
   `bash scripts/local-gate.sh`, `bash scripts/merge-when-green.sh 5`, and
   `gh workflow run ci.yml --ref main` with `cwd` a temp repository on
   `main`. Two rules that exist today still deny: `git push origin main`
   and `bash scripts/release.sh`. In the lead's own session: the Bash call
   `gh api -X POST "repos/{owner}/{repo}/statuses/$(git rev-parse HEAD)" -f
   state=success -f context=guard-test` is refused, the refusal quoted in
   the PR body (the context is `guard-test`, so a guard that failed would
   leave a harmless status, never a false `local-gate`). That check only
   proves the new guard if the session loads the worktree's hook
   (`$CLAUDE_PROJECT_DIR`); if the call goes through, say so and quote
   instead the hook run by hand with that command on stdin.

7. The release, `scripts/release.sh`. In front of the existing check-run
   block, which stays unchanged and still decides:
   - if `ci` and `e2e` both have a newest check run with conclusion
     `success` on the commit, nothing is started;
   - else, if a `ci` or `e2e` check run on the commit is queued or in
     progress, nothing is started and the script waits for that run;
   - else it remembers the ids of the commit's `ci` and `e2e` check runs
     (possibly none), says "No green ci and e2e on <short sha>: starting
     the hosted run (about 17 minutes)." and starts one: `gh workflow run`
     takes a branch or a tag, not a commit, and `main` can move between the
     fetch and the dispatch, so the script always pushes the tag
     `release-check-<short sha>` at the commit, dispatches `ci.yml` with
     `--ref` that tag, and deletes the tag from origin when the script
     exits, also on a failure. If the dispatch is refused, the script
     says "Not released: could not start the hosted run on <short sha>."
     and exits 1 (a commit from before this plan has a workflow file
     without the on-demand trigger and can't be released this way; release
     a newer one);
   - then it polls the commit's check runs every `RELEASE_POLL_SECONDS`
     (default 30), at most `RELEASE_MAX_POLLS` times (default 80, so 40
     minutes), until the newest `ci` and the newest `e2e` check run are
     both completed and, after a dispatch, both newer than the ones it
     remembered (an id it has not seen). Older completed runs never end
     the wait. At the limit: "Not released: the hosted run on <short sha>
     did not finish in time." and exit 1.

   The header comment drops "until the account has GitHub Pro" and says
   the script starts the hosted run. Agents still can't run it (the guard's
   existing rule) → verify: `scripts/release.test.ts`, in a temp repository
   with a bare `origin` that has `main` and `production`, a stub `gh` that
   answers the check-run calls from a list of files in order (the last
   answer repeats) and records every call, a stub `curl` that fails any
   call (nothing in this plan may reach the network; plan 38 replaces it),
   `--yes` and `RELEASE_POLL_SECONDS=0`: (r1) both green → no `gh workflow
   run`, `production` moves to the commit; (r2) no check runs → the tag
   `release-check-<short sha>` exists on origin when `gh workflow run
   ci.yml --ref release-check-<short sha>` is called, exactly one such
   call, the script polls through "queued" and "in_progress" answers, then
   green → `production` moves and the tag is gone from origin; (r3) the
   same for an older commit of `main`; (r4) the started run ends with `ci`
   `failure` → "Not released: ci is failure on <short sha>.", exit 1,
   `production` did not move, the tag is gone; (r5) a check run in
   progress at the start → no `gh workflow run`, no tag, the script waits
   and then releases; (r6) never completed, with `RELEASE_MAX_POLLS=3` →
   the limit line, exit 1, `production` did not move, the tag is gone;
   (r7) an old `ci` success and an old `e2e` failure at the start → one
   dispatch; the same old answer once more after it, then new runs queued,
   then new runs green → `production` moves (the old completed pair did
   not end the wait); (r8) the stub's `gh workflow run` exits 1 → the
   "could not start" line, exit 1, `production` did not move, the tag is
   gone. `bash -n scripts/release.sh` passes. No real run:
   the first real use is Bjarne's deploy session.

8. Skills and docs, each changed to what the scripts now do:
   - `.claude/skills/implement-plan/SKILL.md`, Finish: step 2 stays
     (`ci-local.sh` until green, the fast loop). Step 4 pushes and opens
     the PR as today. Step 5 becomes `bash scripts/local-gate.sh`: red →
     fix, commit, push, run it again; it ends with the status written on
     the pushed head. No `gh pr checks --watch`. E2e runs go through `bash
     scripts/e2e.sh`. The Rebase request ends with `local-gate.sh` instead
     of the CI watch.
   - `.claude/skills/address-review/SKILL.md`: step 4 keeps `ci-local.sh`
     before the push, step 7 becomes `bash scripts/local-gate.sh` on the
     pushed head.
   - `.claude/skills/orchestrate/SKILL.md`: step 0 drops "CI on `main` is
     green"; step 4's "(its CI is already green)" becomes "(its head
     carries `local-gate`)"; step 6 maps each refusal of the merge script:
     a missing or non-success `local-gate`, or a `docs` status on a PR
     with other files → prompt the lead "local-gate is missing on #n's
     head: run bash scripts/local-gate.sh, fix what it reports, push,
     reply FIXED: #n"; a title commitlint rejects → the orchestrator or
     the lead fixes the title with `gh pr edit`, no new gate run; a merge
     conflict or a blocking label as today. Step 9 gains, before the docs
     PR: the full gate once on `main`'s tip in a fresh detached worktree
     (`git worktree add --detach .claude/worktrees/gate-main origin/main`,
     `pnpm install --frozen-lockfile`, `bash scripts/dev-db.sh`, `bash
     scripts/local-gate.sh`, then remove the worktree and its database),
     the result logged with the commit; red means `main` is broken and is
     fixed before anything else merges; item 3's "CI on `main` is green"
     and the report's "Main CI" line become the gate result and the
     commit. The orchestrator starts the hosted workflow only when a
     plan's verify or Bjarne says so; never at the end of a night.
   - `CLAUDE.md` Commands: `bash scripts/local-gate.sh` (the merge gate)
     and `bash scripts/e2e.sh` get a line each; the `merge-when-green.sh`
     and `release.sh` lines stay.
   - `.claude/rules/tests.md`: e2e runs through `bash scripts/e2e.sh`; the
     last bullet says the hosted run and `ci-local.sh` set
     `NEXT_PUBLIC_COMMIT`.
   - `lefthook.yml` header comment: the full set runs in
     `scripts/local-gate.sh`, not "CI".
   - `scripts/ci-local.sh` header comment: it is the first part of the
     local gate and mirrors the hosted `ci` job.
   - `docs/plans/README.md`, "Every step has a verify": a PR is done when
     its head carries `local-gate` instead of "CI is green".
   - `docs/plans/kickoff.md`: "`main` clean and CI green" becomes `main`
     clean and the last run's gate result on its tip.
   - `docs/decisions.md`: rows B5 and A16 replaced and row B10 added after
     B9, word for word as under "Decisions wording".

   → verify: `grep -rn "gh pr checks" .claude/skills CLAUDE.md` prints
   nothing; `grep -rnE "CI (is |on .main. is )?(red|green)|its CI|watch
   CI|Main CI|CI runs the full set|CI green" .claude/skills
   docs/plans/README.md docs/plans/kickoff.md lefthook.yml` prints
   nothing; `grep -rln "local-gate" .claude/skills CLAUDE.md
   docs/plans/README.md docs/decisions.md` lists the three skills,
   `CLAUDE.md`, the README and `docs/decisions.md`; `grep -ln
   "scripts/e2e.sh" CLAUDE.md .claude/rules/tests.md
   .claude/skills/implement-plan/SKILL.md` lists all three; `git diff
   origin/main...HEAD -- docs/decisions.md` shows exactly B5, A16 and B10,
   equal to the text below; `pnpm format:check` passes.

## Decisions wording

Approved by Bjarne on 2026-10-02, before this plan file merged (the docs
PR's body has old and new side by side). The implementation writes these
rows and nothing else in `docs/decisions.md`.

B5, Decision: Auto-merge on green: the orchestrator merges a PR with
`scripts/merge-when-green.sh` when its head commit carries the `local-gate`
status (B10), its title passes commitlint and no review lens marked it
blocking. No hosted run starts on a pull request or on a push to `main`.
The harness deny list and the bash guard are the only guard on `main`.
**2026-09-30**, **2026-10-02** (local gate)

B5, Why: Later waves need earlier ones merged. The hosted run was almost
always a second copy of a run that had passed on the Mac, and it used up
October's Actions minutes in two days
([proposal](plans/runs/2026-10-02-ci-proposal.md)).

A16, Decision: as today, with the second sentence changed to: "Cloudflare
deploys the `production` branch, not `main`: work merges into `main` as
before, and a release is `scripts/release.sh`, which moves `production`
forward to a `main` commit whose `ci` and `e2e` checks passed on GitHub's
runner (fast-forward only, never a squash, so the two never diverge). The
hosted workflow runs only on demand: `release.sh` starts it for the commit
to release and waits for it (B10)." and the date list extended to
**2026-10-01**, **2026-10-02** (hosted run on demand). The Why stays.

B10, Decision: The local run is the merge gate, with proof.
`scripts/local-gate.sh` runs the CI steps, gitleaks and the full Playwright
suite on the Mac and writes the commit status `local-gate` only for a
clean, pushed tree, on the exact commit it tested. A change to only
`docs/**` and `*.md` runs the format check and gitleaks; everything else,
content and audio included, runs everything. Agents can't write the status
by hand, and leads can't start the hosted workflow (bash guard). GitHub
runs `ci` and `e2e` only on demand before a release (A16); there is no
hosted run at the end of a night, so the orchestrator runs the full local
gate once on `main`'s tip at the end of a run. The hosted workflow keeps
cheaper classes for docs-only and content-only pull requests in case its
triggers are switched back on. **2026-10-02**

B10, Why: No hosted minutes per PR instead of about 45, and about 17 per
release. Given up: the second opinion from a clean Linux machine on every
PR. A Linux-only problem, or two PRs that are green alone and break
together, shows at the end-of-run gate or the release run, not on the PR.

## Finish (differs from implement-plan, because the new gate is not on main yet)

1. `bash scripts/ci-local.sh` green, then push and open the PR
   (implement-plan Finish 2 and 4). No hosted run starts: the branch's
   workflow has no pull request trigger. Skip Finish 5.
2. `bash scripts/local-gate.sh` in the worktree on the pushed head: it
   writes `local-gate` on the PR's head. Then the refusals of "Done
   when", their output in the PR body (edit the body; no push is needed
   for them, and the extra commit is never pushed and is removed with
   `git reset --hard origin/pr/39-ci-local-gate` afterwards).
3. Reply `PR: #<n>`. The orchestrator reviews, and on a clean review
   starts the hosted workflow on the branch from the main checkout (`gh
   workflow run ci.yml --ref pr/39-ci-local-gate`): that run is the `ci`
   check the old `merge-when-green.sh` on `main` asks for, and step 5's
   verify. If GitHub refuses to dispatch on the branch, the orchestrator
   asks Bjarne; the lead does not add a trigger back.

## Done when

- In the worktree, on the pushed head: `bash scripts/local-gate.sh` ends
  green and `gh api "repos/{owner}/{repo}/commits/$(git rev-parse
  HEAD)/statuses" --jq '[.[] | select(.context == "local-gate")][0] |
  .state, .description'` prints `success` and a description starting with
  `full`; `gh pr checks <n>` lists `local-gate` as passed.
- A dirty tree is refused: with one untracked file, `local-gate.sh` exits
  non-zero before any step, and `gh api
  "repos/{owner}/{repo}/commits/<head sha>/statuses" --jq length` prints
  the same number before and after.
- A second, unpushed commit is refused: the refusal line and the exit
  code, quoted (GitHub doesn't know that commit, so it can't carry a
  status).
- A hand-written status is refused by the guard (step 6's last verify).
- `pnpm test` is green with the six new test files; `bash
  scripts/ci-local.sh` is green.
- The hosted run dispatched on the branch is green in both jobs, with no
  step skipped but the PR title lint and the failure-only upload; the
  four-lens review has no blocking findings.
- After the merge, by the orchestrator: (a) a throwaway PR from
  `pr/39-gate-proof` that adds a "Proof" line to this file merges through
  `scripts/merge-when-green.sh` on its `local-gate` status, and `gh run
  list -L 5` shows no run for that PR or for its push to `main`; (b) `gh
  workflow run ci.yml --ref main` from the main checkout ends with `ci`
  and `e2e` green on `main`'s tip. That is the only hosted run this plan
  starts on `main`; (c) every lead with an open PR at that time gets the
  Rebase request once, because its branch has no `local-gate.sh` and the
  old port.

## Commits

1. `build(harness): change classes and the e2e wrapper with a per-worktree port`
2. `build(harness): local-gate.sh proves a local run with a commit status`
3. `build(harness): merge-when-green merges on local-gate`
4. `ci(harness): hosted workflow on demand, with change classes`
5. `build(harness): guard denies hand-written statuses, merges and hosted runs from leads`
6. `build(harness): release.sh starts the hosted run and waits for it`
7. `docs(harness): skills, commands and decisions B5, A16, B10 for the local gate`

PR title: `build(harness): local merge gate with proof, hosted ci on demand`.

## Proof

Post-merge proof for "Done when" (a), 2026-10-02: this section reached
`main` through the throwaway PR from `pr/39-gate-proof`, merged by
`scripts/merge-when-green.sh` on its `local-gate` status (docs class), with
no hosted run for the PR or for its push to `main`. The hosted run for (b)
was dispatched once on `main`'s tip after #122 merged.
