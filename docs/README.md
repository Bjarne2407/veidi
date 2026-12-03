# Veidi docs

Everything about Veidi that isn't code. Veidi is a free web app that
teaches Estonian A1–A2 to English speakers in a few minutes a day. An
invite-only beta since October 2026, shut down at the end of January 2027;
the repo stays public as a reference for how it was built (P3, E1).

## What's where

| File | What it answers |
|---|---|
| [product.md](product.md) | What Veidi is, who it's for, what ships when, risks |
| [decisions.md](decisions.md) | Every decision, why it was made, where the detail is |
| [architecture.md](architecture.md) | How it's built: data, API, sync, auth, hosting |
| [standards.md](standards.md) | Engineering rules: layout, TypeScript, lint, tests, review, git |
| [content.md](content.md) | How the curriculum is made and checked; copyright |
| [legal.md](legal.md) | Impressum, privacy, GDPR checklist |
| [story.md](story.md) | The story for telling people (not for the app) |
| [design/spec.md](design/spec.md) | Tokens, type, components, penguin, motion, round 5 and 6 |
| [design/mockups/](design/mockups/) | `round-5.html` is the screen reference, `round-6.html` the feel reference; 1–4 are history |
| [design/brief.md](design/brief.md) | The original brief for the design session (history) |
| [plans/](plans/README.md) | The build: graph, one plan per PR, kickoff, blocked questions, run logs and retros |

## Reading order

- **Visitor:** the repo's `README.md`, then [retro.md](retro.md) and
  [decisions.md](decisions.md).
- **New to the project:** product → decisions → architecture.
- **Plan lead (one plan):** `CLAUDE.md`, your plan file, what its "Read
  first" lists, `docs/decisions.md`, and your plan's entries in
  `docs/plans/blocked.md` (implement-plan Start 2).
- **Main orchestrator:** its start prompt in `docs/plans/runs/`,
  `docs/plans/README.md`, `docs/plans/status.md`, `docs/plans/blocked.md`.
- **Reviewer:** the diff, the plan file, `docs/standards.md`, and for UI PRs
  `docs/design/spec.md` plus the round 5 mockup.
- **Changing a decision:** edit the row in `docs/decisions.md` and the detail
  file in the same commit.

## Rules for this folder

- One topic per file. If two files say the same thing, one of them links
  to the other instead.
- `decisions.md` is the register. Detail files explain; they don't decide
  anything that isn't in the register.
- Mockups are frozen references. Changes to the look go into
  `docs/design/spec.md` first.
- Paths inside docs are written from the repo root (`docs/plans/05-…`), so
  they read the same from any worktree.
