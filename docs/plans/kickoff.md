# Kickoff

How to start the two sessions after planning. Each one starts fresh: it
reads the files, not the planning conversation.

## Session 1: foundation (with Bjarne)

**Before**

- [x] herdr open, this repo as the workspace (the dry run at the end
      needs herdr panes).
- [x] Docker Desktop running.
- [x] On a network where port 22 works: `ssh -T git@github.com-privat`
      answers "Hi Bjarne2407" (uni Wi-Fi blocked it on 30 Sep).
      Port 22 was blocked again on 30 Sep; this repo now goes over
      `ssh.github.com:443` via `git config core.sshCommand` (repo only).
- [x] `gh auth switch --user Bjarne2407`, so `gh auth status` shows
      Bjarne2407 as active (switch back for N3MO work later).
- [x] Node 24 active (`node -v`), pnpm available.

**Start** Claude Code on Opus (`claude --model opus`) at the repo root, then:

```
We're starting Phase 1 of Veidi. Read docs/README.md, then
docs/plans/00-foundation.md and everything it lists under "Read first",
and work through 00-foundation.md step by step with me. Every decision
is already made in docs/decisions.md and docs/standards.md; don't reopen
them. Give me the step list with verify lines first, then go. Stop after
each step's verify and show me the output.
```

**Done when** everything under "Done when" in `00-foundation.md` holds,
including the dry run merging without you touching anything.

## Session 2: overnight orchestrator

**Before you go to sleep**

- [ ] Dry run from session 1 merged, `main` green in CI.
- [ ] Laptop on power, and a herdr pane running `caffeinate -dimsu` so
      macOS doesn't sleep.
- [ ] Docker running; `scripts/dev-db.sh` works for a new worktree.
- [ ] Still on a network with port 22, `gh` still active as Bjarne2407.
- [ ] 1Password unlocked, auto-lock off for the night, and the SSH key
      approved for this session (do one `git push` right before bed).
      A lock or Touch ID prompt stalls the first push at night.
- [ ] Enough Claude usage left for a night: Opus orchestrator, up to 4
      Opus plan leads with Sonnet coders, Opus reviewers. The orchestrator
      waits and resumes on rate limits instead of stopping.
- [ ] `docs/plans/blocked.md` empty, `docs/plans/status.md` absent or
      reset.
- [ ] EKI lists copied: `content/_internal/eki-a1.tsv` and `eki-a2.tsv`
      from `~/Nordakademie/5-semester-tartu/learn-estonian/data/`.

**Start** a new herdr pane at the repo root, Claude Code on Opus in auto
mode (`claude --model opus`), then:

```
/orchestrate
```

The `orchestrate` skill built in 00 holds the whole procedure: read the
graph in `docs/plans/README.md`, keep 4 plan leads busy in their own
worktrees and herdr panes, critical path first, have each PR reviewed by
four fresh Opus lenses, auto-merge on green, rebase dependents, write
blocked questions to `docs/plans/blocked.md`, keep `docs/plans/status.md`
current so a crash or restart resumes where it stopped, and finish with a
morning report in `status.md`.

## Morning after

1. Read `docs/plans/status.md` (the morning report) and
   `docs/plans/blocked.md`.
2. Skim the merged PRs, starting with the critical path (01, 05, 09) and
   anything the report flags.
3. Review the legal draft from 15 and fill in the Impressum env values.
4. Answer `blocked.md`, then restart `/orchestrate` for what's left.
5. Create the accounts from `19-hosting.md` and do 19 together.
