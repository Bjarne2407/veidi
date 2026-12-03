<img src="docs/readme/banner.png" alt="Duolingo had no Estonian. So I built my own, with a team of agents." width="100%">

# Veidi

When I moved to Tartu for a semester, Duolingo had no Estonian course. So
I built my own, and made it a case study in agentic engineering.

Veidi teaches Estonian A1 to English speakers in a few minutes a day. It is
a full-stack web app: spaced repetition, unit tests, offline-safe
progress, accounts, an admin area, 12 units of course content and 922
audio clips.

I set the product, the architecture and the rules, and decided every open
question. Claude Code agents researched options, wrote the code and the
tests, and reviewed each other's work in fresh sessions. In one week the
repo went from empty to a working beta: 188 merged PRs between 2026-09-29
and 2026-10-05.

<p align="center">
  <img src="docs/readme/home.png" alt="Home: the unit test or a review of 95 phrases, and the word of the day" width="24%">
  <img src="docs/readme/lesson.png" alt="A new lesson starts with a short explanation" width="24%">
  <img src="docs/readme/review.png" alt="A review card: fill the gap in Estonian" width="24%">
  <img src="docs/readme/unit-test.png" alt="The unit test that opens the next unit" width="24%">
</p>
<p align="center">
  <img src="docs/readme/progress.png" alt="Progress: a 30-day streak, phrases learned and what needs practice" width="24%">
  <img src="docs/readme/units.png" alt="The units, passed ones and the current one with its lessons" width="24%">
  <img src="docs/readme/settings.png" alt="Settings: sounds, listening exercises, theme, account and data export" width="24%">
  <img src="docs/readme/can-now-say.png" alt="After a lesson: the phrases you can now say, with audio" width="24%">
</p>
<p align="center">
  <img src="docs/readme/admin.png" alt="The admin overview: answers per day, the funnel, practice times and the hardest phrases" width="96%">
</p>

The screens show a simulated learner after 30 days (the repo's own
`scripts/simulate-learner.ts`), light and dark mode, and the admin view.

## How it was built

**My part:** the product spec ([docs/product.md](docs/product.md)), the
architecture and 79 recorded decisions ([docs/decisions.md](docs/decisions.md)),
the engineering standards, the plan for every PR, and the answers to about
170 questions the agents were not allowed to decide.

**The agents' part:** one Claude Code orchestrator ran the plan graph with
up to four plan leads in parallel. Each lead worked in its own git worktree
and handed one step at a time to a coder subagent, then checked the step's
verify command itself.

```mermaid
flowchart LR
  B[Me: spec, decisions, plan file] --> O[Orchestrator]
  O --> L[Plan lead in its own worktree]
  L <--> C[Coder subagent, one step at a time]
  L --> G[Local gate: types, lint, tests, e2e, secrets]
  G --> R[Four reviewers in fresh sessions]
  R -- blocking --> L
  R -- clean --> M[merge-when-green]
  L -. product, copy, legal, design .-> Q[blocked.md] -.-> B
```

What keeps it from becoming vibe coding:

- **A plan per PR.** Every plan in [docs/plans/](docs/plans/README.md)
  names the paths it may touch, its steps and a verify command per step.
  A hook stops a lead that edits outside its paths.
- **Rules in code, not in prompts.** ESLint enforces the layer boundaries
  and size limits (300 lines per file, complexity 12), TypeScript runs at
  maximum strictness, the domain code needs 90% test coverage, and a Bash
  guard keeps agents away from secrets, merges and the gate status.
- **Proof before merge.** `scripts/local-gate.sh` runs typecheck, lint,
  unit, integration and Playwright tests, knip, the Worker build and
  gitleaks, and writes a commit status on the exact commit it tested.
  `scripts/merge-when-green.sh` is the only way to merge.
- **Separate eyes.** Four reviewers (correctness, security, tests, design)
  read only the diff and the plan, each in a fresh session. 1,008 review
  comments on 161 PRs; 69 PRs needed a second round.
- **No guessing.** Product, copy, legal and design questions stop the
  plan and land in [docs/plans/blocked.md](docs/plans/blocked.md) with
  options and a recommendation. I answer, the plan resumes.

### The stack and why

| Choice                                                           | Why                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One Next.js 16 app for UI and API                                | One codebase, one deploy, one language end to end. API routes are plain Route Handlers, no Server Actions, so every endpoint is explicit and validated ([A7](docs/decisions.md))                                                         |
| TypeScript, strict, with Zod at every boundary                   | Client and server share frozen schemas in `src/contracts`; bad input fails at the edge, not deep in the code                                                                                                                             |
| Progress as an append-only event log                             | The client replays events through a pure reducer. No sync conflicts, safe retries, an offline queue in IndexedDB, and a guest's progress merges into an account by union ([A8](docs/decisions.md), [architecture](docs/architecture.md)) |
| Pure domain layer                                                | Scheduling (FSRS-6 via ts-fsrs), the session planner and stats have no I/O, clock or randomness, so they are tested directly                                                                                                             |
| Postgres with Drizzle                                            | Relational data (accounts, sessions, invites, events) with typed queries; Drizzle is light enough for Workers                                                                                                                            |
| Better Auth                                                      | A guest account on day one, then email one-time codes; sessions in the database                                                                                                                                                          |
| Cloudflare Workers via OpenNext, Neon Postgres behind Hyperdrive | About $5 a month, the database in Frankfurt, and a release that only moves the `production` branch to a commit whose CI passed ([A2, A16](docs/decisions.md))                                                                            |
| Vitest, Postgres in Docker, Playwright with axe                  | Unit and UI tests, integration tests against a real database, end-to-end tests with accessibility checks on an iPhone and an Android profile                                                                                             |

## One change, end to end

Issue [#205](https://github.com/Bjarne2407/veidi/issues/205): an axe update
flagged the "slow" audio button, whose accessible name did not match its
visible text. I decided the fix (drop the extra label), and it went through
the same workflow as everything else:

1. The plan: [docs/plans/72-slow-button-name.md](docs/plans/72-slow-button-name.md),
   with its owned paths and a verify per step.
2. The PR: [#210](https://github.com/Bjarne2407/veidi/pull/210), built by a plan lead and a coder subagent, with the gate
   output and the four review comments.
3. The merge through `merge-when-green.sh`, which closed the issue.

## By the numbers

|                    |                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Merged PRs         | 188 in the first week, over 200 in total                                                                                 |
| Plans              | 76 plan files plus the content lane                                                                                      |
| Recorded decisions | 79 in the register, about 170 escalated questions answered                                                               |
| Review comments    | 1,008 on 161 PRs                                                                                                         |
| Code               | about 27,500 lines of TypeScript, 44,000 lines of tests                                                                  |
| Tests              | 2,907 unit and UI tests, 571 integration tests against Postgres, 47 end-to-end tests on an iPhone and an Android profile |

## Where to look

| File                                                                       | What you see                                                            |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [docs/decisions.md](docs/decisions.md)                                     | Every product, architecture, legal and process decision with its reason |
| [docs/plans/README.md](docs/plans/README.md)                               | The plan graph, and how a plan is written                               |
| [docs/plans/runs/2026-10-01-retro.md](docs/plans/runs/2026-10-01-retro.md) | What the first two build runs got right and wrong, and what changed     |
| [docs/plans/blocked.md](docs/plans/blocked.md)                             | The questions agents had to escalate, with my answers                   |
| [.claude/](.claude/)                                                       | The workflow itself: skills, agents, hooks and path rules               |
| [docs/audits/2026-10-01-security.md](docs/audits/2026-10-01-security.md)   | A 99-item security audit of the app                                     |

## What I learned

The short version: narrow plans with a check the agent can run work very
well, fresh-session review finds real bugs, and rules belong in lint, hooks
and scripts rather than in prompts. What didn't work: agents waiting hours
for me, hosted CI that was too expensive at this pace, and coordination
rules that grew heavy. The full retro, and what I'd change in the next
project, is in [docs/retro.md](docs/retro.md).

## Status

Veidi runs at veidi.app as an invite-only beta until the end of January
2027, then it is shut down. If you'd like to try it before then, ask me
for an invite. The repo stays public.

## Run it locally

Needs Node 24, pnpm and Docker.

```sh
pnpm install
pnpm dev:up          # starts Postgres, migrates, runs next dev
pnpm test            # unit and UI tests
bash scripts/e2e.sh  # end-to-end tests
```

## License and credits

Code and course content are MIT licensed ([LICENSE](LICENSE)).
Dependencies keep their own licenses. The audio was generated with
Neurokõne by TartuNLP, University of Tartu. The course content was written
with AI help and checked by scripts and research, not by native speakers.
