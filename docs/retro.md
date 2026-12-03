# Retro of the Veidi build

Written 2026-12-03, when the build closed. Veidi went from its first
commit to an invite-only beta in one week (2026-09-30 to 2026-10-05,
Tartu time, 188 merged PRs), with two smaller runs after it. The spec, the
first plans and the design mockups were written before that first commit,
and the learning logic and the first units were ported from my earlier
single-user app. I wrote the product spec, the architecture and the plans,
decided every escalated question and reviewed the results. Claude Code
agents wrote the code, the tests and most of the docs.

The detail is in the run logs (`docs/plans/runs/`), above all the retro of
the first two runs ([2026-10-01-retro.md](plans/runs/2026-10-01-retro.md)).
This file is the summary across the whole build.

When the build closed, the product spec (`docs/product.md`) and the legal
notes (`docs/legal.md`, `docs/legal/`) were removed, because they planned
a public launch that didn't happen. Older plans and logs still name them,
and the git history has them.

## The setup in one paragraph

Every change is a plan file in `docs/plans/` that names the paths it owns,
its steps and a verify command for each step. An orchestrator session runs
the plan graph with up to four plan leads, each in its own git worktree and
tab of herdr (a terminal multiplexer for agents). A lead hands one step at a time to a coder subagent, runs the
verify itself and commits. Four reviewers (correctness, security, tests,
design) read only the diff and the plan in fresh sessions. A PR merges only
through `scripts/merge-when-green.sh`, and only when `scripts/local-gate.sh`
has written its status on the exact commit. Questions on product, copy,
legal, design, contracts or dependencies are never guessed. They go to
`docs/plans/blocked.md` with options and a recommendation, and I answer
them.

## What worked

- **Narrow plans with a check the agent can run.** Plans that verified
  themselves with a script (content checks, builds, greps) took about 30
  minutes and came back with 0 to 2 blocking findings
  ([retro](plans/runs/2026-10-01-retro.md#what-went-well)).
- **Fresh-session review found real bugs.** 1,012 review comments on 162
  PRs. For example an invite consumed outside its insert transaction ([#45](https://github.com/Bjarne2407/veidi/pull/45)),
  the outbox sending under another user ([#47](https://github.com/Bjarne2407/veidi/pull/47)), a per-email rate-limit
  bypass and a timing oracle in auth ([#17](https://github.com/Bjarne2407/veidi/pull/17)).
- **Rules in lint, hooks and scripts.** Lint enforces the import
  boundaries and size limits, a hook keeps every plan inside its owned
  paths, `bash-guard` stops agents from reading secrets, merging or writing
  the gate status by hand. In the transcripts reviewed for the first
  retro, the deny rules refused every attempt to read a secret, and no red
  PR was merged.
- **Decisions on file.** Every product, legal and design question became a
  short entry with options and a recommendation. 177 of them, and
  each answer stays findable next to the code it changed
  (`docs/plans/blocked.md`, `docs/decisions.md`).
- **A separate audit pass.** The security audit
  ([docs/audits/2026-10-01-security.md](audits/2026-10-01-security.md))
  checked 99 items. It found no critical issue and one high one, fixed with
  a test that failed before the fix. Of ten medium findings six were fixed
  and four stayed open, see the status note in the audit.

## What didn't

- **Waiting on me.** In the first runs, three plans hit the two-round
  review cap and stood still for 4 to 6 hours until I woke up. Reviewers
  also re-raised items that were already escalated. Fixed with a narrow
  third round and "escalated items are notes" (E9).
- **Hosted CI was too expensive for this pace.** The free 2,000 Actions
  minutes ran out after about 30 hours, 40% of them spent on docs-only
  PRs ([ci-proposal](plans/runs/2026-10-02-ci-proposal.md)). The merge
  gate moved to the Mac with proof on the commit (B10, [#122](https://github.com/Bjarne2407/veidi/pull/122)). The gate only
  writes its status for a clean, pushed commit, agents can't write it by
  hand, and every release still gets a hosted run on GitHub.
- **Gates the agents didn't run.** Early leads ran typecheck, lint and
  tests but not knip or the Worker build, so PRs went red at merge time.
  Now one script, the same one the gate runs.
- **Coordination overhead grew.** Rebases after every merge, a shared
  `blocked.md` that conflicted, a 227-line orchestrator skill full of
  special cases. Each rule fixed a real failure, but together they are
  heavy for a newcomer to read.
- **Content without native speakers.** The course text was written with
  AI help and checked by scripts, research and blind back-translation,
  never by a native speaker (P7). Several units needed rework rounds
  ([content/pipeline/validation.md](../content/pipeline/validation.md)).
- **Understanding lagged behind output.** The agents shipped faster than I
  could follow every subsystem in depth. Plans and decisions kept the
  intent. The code itself I read later, area by area.

## What I'd change next

Issue [#208](https://github.com/Bjarne2407/veidi/issues/208) holds the research for a rebuilt harness. It was not built for
Veidi, because the app stops at the end of January 2027 and the workflow
shown here should be the one that actually built it. The next project
starts from it:

- One short root instruction file (`AGENTS.md`), path-scoped rules for
  the rest, skills in the official Agent Skills format.
- One review skill with a file per perspective, a validator that rechecks
  each finding before it is posted, and a browser lens that drives the app
  and takes screenshots.
- A simpler orchestrator with general guidance and deterministic checks,
  instead of a long script of special cases.
- Only irreversible or wide decisions wait for me. The rest goes ahead
  and lands in a decision log.
- Each PR says what to understand and why it was done this way, so my
  understanding keeps up with what the agents ship.

## Known open items

- A stale guest request can, rarely, clear a newer session cookie after a
  sign-in. The reproducible case is fixed in plan 71. Closing the whole
  class needs a small change in `src/server/auth` (blocked.md, "71
  home-sheet-closes stale guest request").
- The test-out questions from plans 57 and 58 shipped as written
  (blocked.md, 2026-10-04).
- Security findings left open on purpose for an invite-only beta that
  shuts down in January 2027 (audit R11 and R21, blocked.md "28"). Event
  writes have a size limit per request but no limit per user over time.
  Sign-in codes allow 15 guesses per 10 minutes per address and there is
  no lockout across codes, because a lockout would let a stranger lock
  someone out. `DEPLOY_ENV` still defaults to `local` in
  `src/server/env.ts`. Dropping the default was planned for after the
  beta. A Cloudflare rate-limiting rule on `/api/` (audit CF-09)
  is in place in front of them. A public launch would have closed these
  first.
