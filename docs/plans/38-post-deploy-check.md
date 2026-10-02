# 38 post-deploy-check

Wave 9 · depends on 19 (once merged), the first deploy and 39 · lane `tooling` · branch `pr/38-post-deploy-check` · coder `sonnet`

## Goal

A release proves itself. After `scripts/release.sh` moves the
`production` branch, it waits until Cloudflare serves the new build and
then checks the live site from outside: `GET https://veidi.app/` answers
200, and `GET https://veidi.app/dev/kit` and `GET
https://veidi.app/dev/screens` both answer 404 (which proves the new build
runs with `DEPLOY_ENV=production`, blocked.md "04 ui-kit · 2026-09-30 06:40"
and "28 security-audit deploy-preconditions"). Any other answer,
or the old build still being served at the timeout, fails the release
loudly. Asked by Bjarne on 2026-10-01 (blocked.md "19 hosting
follow-ups", item 4).

The version signal is `/BUILD_ID`: Next writes a new id on every build,
and the Workers assets binding serves it as a static file with
`Cache-Control: public, max-age=0, must-revalidate`
(`docs/audits/2026-10-01-security.md`, section 3 table and line 1860).
`next.config.ts` sets no `generateBuildId`, so each build's id differs.
Without a changed `/BUILD_ID` the check never passes: there is no
"200 alone" fallback, because the previous Worker answers 200 and 404
seconds after the push, long before Workers Builds has finished.

One limit stays: a changed id proves a new build is served, not that it
is the build of `<sha>` (`src/**` is off limits, so the id can't carry
the sha). If an earlier release's build is still running when the next
release pushes, the earlier build going live passes phase 1. The failure
lines say to wait for the previous build before releasing again.

`scripts/release.sh` is not on `main` yet; it lands with plan 19. This
plan starts only after 19 has merged and Bjarne has done the first
deploy, and reads the merged `release.sh` before writing anything. If
the deployed site doesn't serve `/BUILD_ID` (404, or the same id after a
release Bjarne confirms was built), the plan stops and `/escalate`s how
the new version is detected; it never falls back to the 200 poll.

## Owns

- `scripts/release.sh` (reading `/BUILD_ID` before the push and calling
  the check after it, plus an empty-sha guard; the fast-forward logic
  stays as plan 19 wrote it).
- `scripts/post-deploy-check.sh` (new, the check itself, so it can be
  tested alone) and `scripts/post-deploy-check.test.ts` (new, vitest
  collects every test file under scripts/).
- `scripts/release.test.ts` (plan 39's tests of `release.sh`; this plan
  replaces their failing `curl` stub with one that answers `/BUILD_ID`,
  or runs those cases with `--no-check`, so they stay green and never
  reach veidi.app).
## Off limits

- `wrangler.jsonc`, `open-next.config.*`, every other hosting
  file, `src/**` (no health or version endpoint is added), `next.config.ts`,
  `package.json`. The check never runs `wrangler`, never deploys, never
  moves `production`, and never talks to the Cloudflare account: it only
  fetches public URLs with `curl`.

## Read first

- `scripts/release.sh` as merged by plan 19 and changed by plan 39 (it
  starts the hosted run and waits before the check-run block; this plan
  leaves that part alone), and plan 19's file
  (`docs/plans/19-hosting.md`, the "Decided since" section and A16 in
  `docs/decisions.md` win over its older text).
- `scripts/merge-when-green.sh` for how the repo's scripts report and
  fail.
- `src/app/dev/kit/page.tsx` and `src/app/dev/screens/page.tsx:225`: the
  two separate `DEPLOY_ENV` gates the check covers.

## Steps

1. `scripts/post-deploy-check.sh` has two modes.
   `post-deploy-check.sh --read-id <base-url>` reads the live id once and
   prints it; `post-deploy-check.sh <base-url> <old-build-id> <sha>
   [timeout-seconds]` (default timeout 600 s) is the check. Behavior:
   - A build id is a 200 answer whose body is one token matching
     `^[A-Za-z0-9_-]{1,64}$` (exactly one trailing `\n` is stripped,
     before the `$(…)` capture can strip more: the body is checked with
     its newlines intact, so `abc\n\n` is not an id). Anything
     else (another status, an empty body, an HTML page) is not an id.
     Only a validated id is ever printed; any other body is never echoed.
   - Streams: stdout carries only a validated id (in `--read-id` mode)
     and the check's pass lines; every usage, reason and failure line
     goes to stderr, so `old_id=$(…)` in `release.sh` captures nothing
     but an id.
   - `<old-build-id>` must match `^[A-Za-z0-9_-]{1,64}$` (`none` from
     step 3 passes) and `<sha>` must match `^[0-9a-f]{7,40}$`; anything
     else, including empty, exits non-zero at once with a usage line,
     before any request (both values are printed back in the rerun line,
     which is meant to be pasted into a shell).
   - Every request is `curl` with `--max-time` (10 s, or the whole
     seconds left of the timeout if less), on `/BUILD_ID` requests also
     `--max-filesize 4096` and the body cut with `head -c 4096` before it
     is validated (other paths only count the status), a
     `Cache-Control: no-cache` request header, `--proto '=https,http'`, no
     `-L` (the status of the first response counts) and never
     `-k`/`--insecure`; `-q` is the first argument of every curl call so
     `~/.curlrc` is never read. The base URL must match in full
     `^https://[A-Za-z0-9.-]+(:[0-9]+)?$` or
     `^http://(127\.0\.0\.1|localhost)(:[0-9]+)?$`; anything else exits
     non-zero with a usage line before any request. A timeout that isn't
     `^[0-9]+$` or a `POLL_INTERVAL_SECONDS` that isn't
     `^[0-9]+(\.[0-9]+)?$` gets the usage line too; values reach `awk`
     only through `-v`. Ids are printed with `printf '%s\n' "$id"` and
     compared quoted (an id may start with `-`). When less than
     1 s of the timeout is left, the script stops and fails; it never
     passes 0 to `--max-time`.
   - Polling sleeps `POLL_INTERVAL_SECONDS` (env, default 5; the tests set
     a fraction of a second). Bash arithmetic is integer only, so the cap
     at the time left is computed with `awk`; the script runs on bash 3.2.
     The clock is `date +%s` (whole seconds), read at the start and before
     every request.
   - `--read-id`: one request to `<base-url>/BUILD_ID` with a 10 s
     `--max-time`. A build id → print it, exit 0. Otherwise exit non-zero
     with the status (or "no answer") and "not a build id".
   - Phase 1, new build: poll `<base-url>/BUILD_ID` until it answers a
     build id that differs from `<old-build-id>`. Anything else keeps
     polling. At the timeout it fails with the last status, the last
     validated id seen (if any) and the id it was waiting to change from.
   - Phase 2, the new build answers: poll `<base-url>/` until it answers
     200 within the same overall timeout, then read `<base-url>/BUILD_ID`
     once more and require the new id from phase 1 (during rollout the
     old Worker can still serve `/`). On the old id, keep polling `/` and
     re-reading within the same timeout; any other answer to the re-read
     fails as in phase 3, naming the status or id seen. Any non-200 from
     `/` (including 3xx and 5xx) keeps polling; at the timeout it fails
     naming the last status of `/` and 200 expected.
   - Phase 3, local mode is off: `<base-url>/dev/kit` and
     `<base-url>/dev/screens` must each answer 404 once (no polling). Any
     other status fails with the URL, the status and "404 expected; the
     new build may run without DEPLOY_ENV=production". Each dev path is
     tied to the new build: the order is `/BUILD_ID`, `/dev/kit`,
     `/BUILD_ID`, `/dev/screens`, `/BUILD_ID`, and each of these three
     id reads must still be the new id from phase 1 (during rollout the
     old Worker can still answer). If one equals `<old-build-id>` the
     check fails with "the old build answered phase 3; rerun the check";
     any other answer fails naming the status or id actually seen. The
     check stops at the first failure in this order.
   - It prints one line per passed check. Every failure line is followed
     by four fixed lines: "production is at <sha>; nothing was rolled
     back.", "Check the Workers Builds log in the Cloudflare dashboard.",
     "Wait for any earlier build to finish before releasing again." and
     "Rerun the check: bash scripts/post-deploy-check.sh <base-url>
     <old-build-id> <sha>" with the real values (rerunning `release.sh`
     says "Nothing to release" and does not check). A phase 3 failure
     where a dev path answered 200 adds that the dev pages are public now:
     set `DEPLOY_ENV=production` as a build and runtime variable, then
     retry the build in the Cloudflare dashboard or release a new commit,
     and rerun the check; or roll back in the Cloudflare dashboard
     (rerunning `release.sh` on the same sha does nothing). `--read-id` failures print only their reason
     line, never the four lines. Exit code 0 only when all checks pass.
   → verify: `scripts/post-deploy-check.test.ts` starts a local HTTP
   server on a free port whose answers each case scripts and which
   records every request's path and headers (every server listens on
   `127.0.0.1` only), and runs the script against
   it with `POLL_INTERVAL_SECONDS=0.2`. Pass cases use a timeout of 10 s
   (they return as soon as they pass), cases meant to time out 2 s
   (whole-second clock: a 1 s timeout could fail before the first
   request); every case sets a vitest per-test timeout of 15 s, and the
   cases that run to a timeout are `it.concurrent` (each has its own
   server and port). One recording `curl` wrapper, first on `PATH`, logs
   every call's arguments and execs the real curl; it is used in (a),
   (n) and (o). Cases, each
   asserting the exit code and the printed lines:
   (a) new id at once (a 64-character id starting with `-` and
   containing `_`, served with a trailing newline), `/` 200 with a
   body over 4096 bytes, both dev paths 404 → passes, every recorded
   request carries `Cache-Control: no-cache`, and the last five recorded
   paths are exactly `/BUILD_ID`, `/dev/kit`, `/BUILD_ID`,
   `/dev/screens`, `/BUILD_ID`, the path before them is `/BUILD_ID` (the
   phase 2 re-read) and the one before that `/`; run with a timeout of
   60 through the wrapper, every logged `--max-time` is exactly 10, every
   `/BUILD_ID` call carries `--max-filesize 4096`, every call carries
   `--proto =https,http`; stderr is empty and the pass lines are on
   stdout;
   (b) old id (starting with `-`) for the first two polls, then the new
   id → passes, and the server saw at least three `/BUILD_ID` requests;
   (c) old id (starting with `-`) until the timeout → fails, names the
   old id, and the rerun line carries it verbatim;
   (d) `/BUILD_ID` 404 until the timeout → fails, names 404;
   (e) `/BUILD_ID` 200 with an empty body, (e2) an HTML page, (e3) a
   65-character token, (e4) `abc def` and `abc/def`, (e5) a body over
   4096 bytes, (e6) `abc\ndef`, `abc\r\n` and `abc\n\n`, until the timeout → each
   fails, and the body is not printed;
   (f) `/` 500 until the timeout → fails, names 500, and the failure
   line and the four fixed lines are on stderr and absent from stdout;
   (g) `/` 500 twice, then 200 → passes, the server saw at least three
   `/` requests;
   (g2) `/` 200 the first time while the phase 2 re-read answers the old
   id, then `/` 500 until the timeout → fails, names 500 (the old
   Worker's 200 didn't pass the check); (g3) `/` 200 with the re-read
   answering the old id once, then `/` 200 with the re-read answering the
   new id → passes, the server saw at least two `/` requests; (g4) the
   re-read answers 500 → fails, names 500;
   (h) `/` 308 to a second local server that answers 200, until the
   timeout → fails, names 308, and the second server recorded no request;
   (i) `/dev/kit` 200 and (j) `/dev/screens` 200 → each fails with the
   full URL, 200 and the literal "404 expected; the new build may run
   without DEPLOY_ENV=production", and the "dev pages are public now"
   line shows;
   (k) `/dev/kit` 500 → fails, names 500 and 404 expected, and the "dev
   pages are public now" line is absent;
   in (i) to (k) the server saw exactly one request to that dev path; the
   "dev pages are public now" line is absent in every phase 1 and phase 2
   failure case and in (m3);
   (l) the last `/BUILD_ID` read of phase 3 answers the old id → fails
   with the literal "the old build answered phase 3; rerun the check",
   which is absent in (l2) and (l3); (l2) that read answers 500 → fails,
   names 500; (l3) it answers a third valid id → fails, names that id;
   (l4) the read between `/dev/kit` and `/dev/screens` answers the old id
   → fails with the same literal, and the server recorded no
   `/dev/screens` request; (l5) the first phase 3 read (before
   `/dev/kit`) answers the old id → fails with the same literal, and the
   server recorded no `/dev/kit` request;
   (m) a `/` request that never answers, timeout 2 s → the server
   recorded the hanging `/` request, the failure line says "no answer",
   and elapsed time is under the timeout plus 2 s; (m2) the same for a
   hanging `/BUILD_ID` in phase 1 and (m3) a hanging `/dev/kit` in phase
   3; the test destroys the hanging sockets in teardown;
   (o) `/BUILD_ID` answers the old id, timeout 2 s, through the
   recording wrapper → the script fails, every logged `--max-time` value is an
   integer from 1 to 10 (none is 0), and elapsed time is under the
   timeout plus 2 s (no server-side switch: the server can't see the
   script's whole-second clock);
   (p) an empty `<old-build-id>`, an empty `<sha>`, an old id
   `a;touch x`, an old id of 65 characters, a sha `ABC1234`, a sha
   `abc12` and a sha `abc1234;touch x` → each exits non-zero with the
   usage line on stderr, no recorded request, no file `x` and none of
   the four fixed lines; the old id `none` with a valid sha is accepted; (p2) base URL `file:///etc/passwd`, `ftp://127.0.0.1`,
   `http://example.invalid`, `http://127.0.0.1.example.invalid`,
   `http://localhost.example.invalid`, `http://localhost@evil.example`,
   `https://veidi.app/` and `https://veidi.app/x` → each refused with the usage line, no request, no "no answer" line
   and none of the four fixed lines; `--read-id http://example.invalid`
   is refused the same way; a timeout `a[$(touch x)]`, and
   `POLL_INTERVAL_SECONDS` set to `1;system("touch x")` and to `0.2x`,
   each get the usage line, no request, and no file `x` appears;
   (n) `--read-id`: a build id starting with `-` → prints exactly that
   id and a newline on stdout, exit 0; 404, 500, an empty
   body, an HTML body and no answer (a closed port, so it is refused at
   once) → each exits non-zero with the reason on stderr, stdout is
   empty, no body is printed and not the four fixed lines; through the
   wrapper, the `--read-id` call carries `--max-time 10`.
   Every other failing case of step 1 (all but (n), (p) and (p2); step
   2's (r1), (r3) and (r6) stop before the check and are not meant)
   asserts the four fixed lines with the values it passed. The lead runs
   the test file once on macOS with `/bin/bash` first on `PATH` and
   pastes `/bin/bash --version`'s first line and the result in the PR
   body (bash 3.2). Red before the script exists (show the failing run), green
   after.
2. Hook it into `scripts/release.sh`. Right after the `rev-parse` that
   sets `$sha`, a guard `[ -n "$sha" ]` stops with "Not released: no
   commit sha." and exit 1 (an empty sha would make the push delete
   `production`). Near the top, `cd "$(git rev-parse --show-toplevel)"`
   so the relative script path works from any subdirectory. As the last
   thing before the push to `production` (after the "Type 'release'"
   prompt, so `old_id` is fresh),
   `if ! old_id=$(bash scripts/post-deploy-check.sh --read-id
   https://veidi.app); then <hint>; exit 1; fi` (a bare assignment would
   exit under `set -e` before the hint prints). The release stops before
   pushing, prints the reason and says that a release while the live id
   can't be read goes through `bash scripts/release.sh --no-check`.
   `--no-check` pushes as plan 19 wrote it, skips the read and the check,
   and prints "post-deploy check skipped; check by hand:" followed by the
   exact commands `curl -s -o /dev/null -w '%{http_code}'
   https://veidi.app/` (200 expected), and the same for `/dev/kit` and
   `/dev/screens` (404 expected). Without `--no-check`, after a
   successful push the last command of the script is exactly
   `bash scripts/post-deploy-check.sh https://veidi.app "$old_id" "$sha"`
   under `set -euo pipefail`, with nothing after it and no `||`, `if` or
   `&&` around it, so its exit code is the release's. `release.sh` passes
   only the literal `https://veidi.app` (plain http is for the local test
   server only) →
   verify: `bash -n scripts/release.sh scripts/post-deploy-check.sh`
   (the floor; it always runs); `shellcheck scripts/*.sh` if shellcheck is
   installed (the PR body says which); `scripts/post-deploy-check.test.ts`
   gets one more case that reads `release.sh` and asserts: `set -euo
   pipefail` is present, its last non-empty, non-comment line equals the
   exact call above, the `--read-id` call comes after the `read -r -p`
   prompt line and before the `git push`,
   `--no-check` is handled before the read, and `release.sh` has no curl
   invocation (its only `curl` text is the three printed hint lines).
   In `post-deploy-check.sh`, with backslash continuations joined first,
   a curl call is a line whose command word is `curl` (leading
   whitespace, then `curl`, or `curl` after `$(`; echoed or quoted text is
   not a call): every such call has `-q` as its first argument, carries
   `--max-time`, and none matches
   `(^|\s)-[A-Za-z]*[kL][A-Za-z]*(\s|$)|--insecure|--location`; and no
   non-comment line of the whole file matches `--insecure|--location`
   (flags hidden in a variable or array are caught there and by (a)'s
   wrapper log). Behavioural cases copy
   `release.sh` and `post-deploy-check.sh` into a temp dir holding a
   throwaway git repo with no remote, and run with `PATH` set to a stub
   dir plus `/usr/bin:/bin` only, so a missed stub fails locally and never
   reaches origin. The stub dir holds `git`, `curl` and `gh`, each
   recording its calls (setup asserts all three are executable, and
   every case that expects a curl call asserts the call log holds that
   curl entry, since `/usr/bin/curl` sits on the fallback `PATH`): `git`
   answers `fetch`, `rev-parse`, `merge-base`,
   `log` and `diff` as a fast-forward release needs and records `push`;
   `gh` answers `api …/check-runs` with successful `ci` and `e2e` runs.
   Every case runs `release.sh --yes` (no prompt), and (r1), (r2), (r4),
   (r5) and (r6) assert the stub `gh` was called, so a stop comes from the read
   or the guard, never from the checks or the prompt: (r1) `/BUILD_ID`
   answers 404 → non-zero exit, the reason line naming 404, the
   `--no-check` hint, no recorded `git push`; (r2) `--no-check` → exit 0,
   `git push` recorded, the skipped line with the curl commands printed,
   curl never called; (r3) `rev-parse` prints
   an empty sha with exit 0 → non-zero exit, "no commit sha", no push;
   (r4) curl answers an old id starting with `-` on `--read-id`, then a
   new id, `/` 200 and `/dev/kit` 200 → `git push` recorded, non-zero
   exit, and the rerun line carries the stubbed old id and sha verbatim;
   (r5) the same with both dev paths 404, started with its working
   directory in a subdirectory of the temp repo (the stub answers
   `rev-parse --show-toplevel` with the temp dir) → exit 0; (r6) the stub
   `git push` exits 1 → non-zero exit, exactly one curl call (the
   `--read-id`) and none of the four fixed lines. The stubs append to one
   shared call log, and (r4) and (r5) assert the first curl call precedes
   the `git push` entry.
3. One manual proof against the live site, read-only: `bash
   scripts/post-deploy-check.sh https://veidi.app none <current
   production sha> 60` (the live id differs from "none", so phase 1 passes
   at once and phases 2 and 3 run against the live build) → verify: all
   four check lines and the phase 3 id re-read pass; the lead pastes the
   output into the PR body (as for step 4's output). If
   the site isn't deployed yet, or `/BUILD_ID` isn't served, this plan
   isn't ready: stop and say so (see Goal).
4. Gates → verify: `bash scripts/ci-local.sh` green.

## Done when

- A release fails loudly when the new build isn't served before the
  timeout, when `/` doesn't answer 200, or when `/dev/kit` or
  `/dev/screens` doesn't answer 404.
- A failed check says that `production` is at the new sha, that nothing
  was rolled back, where the build log is, and how to rerun the check.
- The release stops before pushing when the live id can't be read, and
  `--no-check` is the named way past that.
- The check's test covers the pass cases, every fail case and
  `--read-id` in step 1, and the placement of the calls in `release.sh`.
- Nothing in this plan deploys or touches the Cloudflare account.
- The head carries `local-gate` (plan 39's gate; no hosted run starts on a
  PR any more); the four-lens review has no blocking findings.

## Commits

`feat(harness): post-deploy check script` · `feat(harness): release runs
the post-deploy check`.
