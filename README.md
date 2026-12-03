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

The screenshots show a learner after 30 days, simulated with `scripts/simulate-learner.ts`, and the admin view of the same test data, where no invites were seeded.

## How it was built

I wrote the plans, made the decisions, and reviewed and tested what came
back. The agents wrote the code, the tests and most of the docs. The code
itself I read area by area, often later. The costs were the domain, Cloudflare at $5 a month, a mailbox for hello@veidi.app and my Claude subscription.

<img src="docs/readme/workflow.png" alt="The workflow: a plan, a lead agent in its own worktree, a coder agent per step, the local gate, four reviewers, merge-when-green. Product, copy and legal questions go to me." width="100%">

Every change starts as a plan file that lists the files it may touch, its
steps and a command that checks each step. A lead agent runs one plan in
its own git worktree, a merge needs a passing gate and no open blocking review finding, most PRs got three or four fresh-session reviews, and product, copy, legal and design questions come to me. How
this works in detail is in [docs/plans/README.md](docs/plans/README.md).

<img src="docs/readme/numbers.png" alt="One week, 188 PRs. 334 blocking review findings before merge, 177 escalations the agents brought to me, 79 decisions on record" width="100%">

## What I learned

**Write the plan first, and decide early.** Fixing a plan is much easier
than fixing the code afterwards. I made sure I understood the options
before I picked one, and every decision is in
[docs/decisions.md](docs/decisions.md) with its reason.

**Let deterministic checks decide.** If a model tests your app, the result
depends on the model and the prompt, and the next run can say something
else. A test checks the same thing every time. Veidi's gate runs
typecheck, lint, 2,907 unit and UI tests, 571 integration tests against
Postgres, 47 end-to-end tests on emulated iPhone and Android profiles, and a
secret scan. No code merges without it.

**Give the agents rules that are hard to skip.** Lint decides which layer
may import which and how big a file can get. Hooks stop an agent from editing files another plan owns, block the obvious ways to read secrets, and refuse a merge past the gate.
With these rules and the gate in place, I could check the agents' work by
its evidence instead of reading every line first.

**Use fresh sessions for review.** The reviewers start from the diff and
the plan, with no memory of how the code was written. They still found
real bugs, for example an invite that was used up outside its database
transaction, and the sync sending events under the wrong user.

**More tests didn't mean better tests.** The agents wrote about 3,500 of
them. The domain and server tests check real behaviour, but many UI tests
only check that a button or a text is there. When I renamed one button,
eight test files had to change. Next time I'd ask for fewer tests on the
level of behaviour, and add mutation testing to the gate.

What didn't work, and what I'd change in the next project, is in
[docs/retro.md](docs/retro.md).

## Stack

Next.js 16 on Cloudflare Workers, Postgres with Drizzle, Better Auth, and
progress as an append-only event log that the client replays. Why each
part was chosen is in [docs/decisions.md](docs/decisions.md), and how they
fit together is in [docs/architecture.md](docs/architecture.md).

## Status

Veidi runs at veidi.app as an invite-only beta until the end of January 2027. If you'd like to try it before then, ask me for an invite through my
[GitHub profile](https://github.com/Bjarne2407). The repo stays public
after that.

To run it locally you need Node 24, pnpm and Docker. `pnpm install` and
`pnpm dev:up` start Postgres, migrate and run the app.

## License and credits

Code and course content are MIT licensed ([LICENSE](LICENSE)).
Dependencies keep their own licenses. The audio in `public/audio/` was
generated with Neurokõne by TartuNLP, University of Tartu, whose terms
don't restrict this use (decision A12). The test fixture
`src/domain/__fixtures__/old-fsrs.mjs` is ported from
[py-fsrs](https://github.com/open-spaced-repetition/py-fsrs), MIT,
© 2022 Open Spaced Repetition. The course content was written with AI help
and checked by scripts and research, not by native speakers.
