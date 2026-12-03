# Kickoff

How to start an orchestrator run. The run starts fresh: it reads the
files and its start prompt, not the planning conversation. The foundation
session (plan 00) is done; its checklist is in git history.

## Before every run (Bjarne)

Tick these fresh each time; nothing carries over from the last run.

- [ ] `main` clean and the last run's gate result on its tip green; no
      worktrees but the main checkout (`git worktree list`);
      `docs/plans/status.md` moved away.
- [ ] Laptop on power, lid open or clamshell with a display, and a herdr
      pane running `caffeinate -dimsu`.
- [ ] Docker running; `scripts/dev-db.sh` works in a new worktree.
- [ ] GitHub over SSH (`git ls-remote origin`), `gh auth status` shows
      Bjarne2407. This repo goes over `ssh.github.com:443`.
- [ ] 1Password unlocked with auto-lock set to Never and "lock on sleep"
      off for the night. SSH agent: approval per application, remembered
      until 1Password quits. Check: a signed commit and a push in a
      brand-new herdr tab finish without a prompt. A usage-limit pause
      doesn't lock it, sleep does. Only for an unattended night run, so
      signed commits never wait on a prompt; normal locking afterwards.
- [ ] Claude usage: enough left for an Opus orchestrator, 4 Opus leads
      with their coders and Opus reviewers. A limit pauses every lead at
      once; they resume by themselves.
- [ ] EKI lists in `content/_internal/` (C-stages that need them run from
      the main checkout).

## Start

A new herdr pane at the repo root, Claude Code on Opus in auto mode
(`claude --model opus --permission-mode auto`), then paste the run's start
prompt from `docs/plans/runs/<date>-night-prompt.md`. It invokes
`/orchestrate` with the work order and the rules for that night.

## After

The run ends with every worker finished, a docs PR carrying blocked.md
and the run log, and a report (orchestrate step 9). Answer blocked.md in
a decision session: each answer becomes a State line or a decisions.md
row, committed through a `pr/docs-*` PR.
