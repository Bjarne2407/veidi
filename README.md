<img src="docs/readme/banner.png" alt="Duolingo had no Estonian. So I built my own, with a team of agents." width="100%">

# Veidi

I moved to Tartu for a semester and wanted to learn some of the local
language. A university course didn't fit into my time, Duolingo had no
Estonian, and the other online resources didn't match the way I like to
learn. So I built a small local setup with Claude, just for me.

Some friends saw it and wanted it too. I decided to turn it into a real
full-stack app, built together with Claude Code agents, and go through the
whole process once, from the first plan to deployment.

Veidi teaches Estonian A1 to English speakers in a few minutes a day. It
has spaced repetition, a test at the end of each unit, progress that
survives going offline, accounts, an admin area, 12 units of content and
922 audio clips.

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

The screenshots show a learner after 30 days, simulated with the repo's own
`scripts/simulate-learner.ts`, and the admin view.

## How it was built

I wrote the plans, made the decisions, and reviewed and tested what came
back. The code itself I read area by area, often later. The agents wrote the code, the tests and most of the docs. It still
took real time, but much less than programming everything myself. The
costs were the domain, Cloudflare at $5 a month and my Claude
subscription, whose token budget I used up.

<img src="docs/readme/workflow.png" alt="The workflow: a plan, a lead agent in its own worktree, a coder agent per step, the local gate, four reviewers, merge-when-green. Product, copy and legal questions go to me." width="100%">

Every change starts as a plan file in [docs/plans/](docs/plans/README.md).
It lists the files the change may touch, the steps, and a command that
checks each step. An orchestrator session runs up to four plans at once.
Each plan gets a lead agent in its own git worktree, which hands one step
at a time to a coder agent and runs the check itself.

When a plan is done, `scripts/local-gate.sh` runs everything on my Mac and
writes its result onto that exact commit. Four reviewer agents then read
the diff in fresh sessions, one each for correctness, security, tests and
design (design only for UI changes). Agents can only merge through
`scripts/merge-when-green.sh`, and only with a passing gate.

Some questions are never decided by an agent. Product, copy, legal and
design questions go into [docs/plans/blocked.md](docs/plans/blocked.md)
with the options and a recommendation, and I answer them.

<img src="docs/readme/numbers.png" alt="One week, 188 PRs. 334 blocking review findings before merge, 177 escalations the agents brought to me, 79 decisions on record" width="100%">

## What I learned building this with agents

**Write the plan first, and decide early.** I wrote every plan before any
code and made sure I understood the options before I picked one. Fixing a
plan is much easier than fixing the code afterwards. The decisions are in
[docs/decisions.md](docs/decisions.md), each with its reason.

**Let deterministic checks decide.** If a model tests your app, the result
depends on the model and on the prompt, and the next run can say something
else. A deterministic test checks the same thing every time. Veidi's gate
runs typecheck and lint, 2,907 unit and UI tests, 571 integration tests
against Postgres, 47 end-to-end tests on an iPhone and an Android profile,
and a secret scan. No code merges without it.

**Give the agents rules that are hard to skip.** Lint decides which layer may
import which and how big a file can get. A hook stops an agent from editing
files that another running plan owns, and another keeps agents away from
secrets and from merging. With the plan, the gate and these rules in
place, I could check the agents' work by its evidence instead of reading
every line first.

**Use fresh sessions for review.** The reviewer agents start from the
diff and the plan, with no memory of how the code was written. They still found real bugs, for example an invite that was
used up outside its database transaction, and the sync sending events
under the wrong user.

**More tests didn't mean better tests.** The agents wrote about 3,500 of
them. The domain and server tests check real behaviour, but many UI tests
only check that a button or a text is there. When I renamed one button,
eight test files had to change. Next time I'd ask for fewer tests on the
level of behaviour, and add mutation testing to the gate, so every test
has to show that it catches a real bug.

What didn't work, and what I'd change in the next project, is in
[docs/retro.md](docs/retro.md).

## The stack

| Part           | Choice and reason                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App and API    | One Next.js 16 app. One codebase and one deploy. The API is plain Route Handlers with Zod, no Server Actions, so every endpoint is explicit ([A7](docs/decisions.md))                                                                             |
| Language       | TypeScript in strict mode, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Client and server share frozen schemas in `src/contracts`                                                                                            |
| Progress       | An append-only event log, replayed on the client by a pure reducer. Sync only appends events, so there are no rows to merge, retries are safe, there is an offline queue, and a guest's progress merges into an account ([A8](docs/decisions.md)) |
| Learning logic | FSRS-6 scheduling, the session planner and stats in `src/domain`, with no I/O, clock or randomness, so they are easy to test                                                                                                                      |
| Database       | Postgres with Drizzle, light enough to run on Workers                                                                                                                                                                                             |
| Login          | Better Auth. A guest account on day one, then email codes                                                                                                                                                                                         |
| Hosting        | Cloudflare Workers via OpenNext, Neon Postgres behind Hyperdrive. A release moves the `production` branch to a commit whose CI passed ([A16](docs/decisions.md))                                                                                  |
| Tests          | Vitest, Postgres in Docker for integration tests, Playwright with axe for end-to-end and accessibility                                                                                                                                            |

## Where to look

| File                                                                     | What you see                                                    |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| [docs/decisions.md](docs/decisions.md)                                   | Every product, architecture, legal and process decision and why |
| [docs/plans/README.md](docs/plans/README.md)                             | The plan graph and how a plan is written                        |
| [docs/plans/blocked.md](docs/plans/blocked.md)                           | The questions the agents escalated, with my answers             |
| [docs/retro.md](docs/retro.md)                                           | What worked, what didn't and what I'd change                    |
| [.claude/](.claude/)                                                     | The workflow itself, with skills, agents, hooks and path rules  |
| [docs/audits/2026-10-01-security.md](docs/audits/2026-10-01-security.md) | A 99-item security audit of the app                             |

## Status

Veidi runs at veidi.app as an invite-only beta until the end of January 2027. If you'd like to try it before then, ask me for an invite through
my [GitHub profile](https://github.com/Bjarne2407). The repo
stays public after that.

## Run it locally

Needs Node 24, pnpm and Docker. The full gate also needs `gitleaks`, and
the end-to-end tests need `pnpm exec playwright install chromium webkit`.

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
