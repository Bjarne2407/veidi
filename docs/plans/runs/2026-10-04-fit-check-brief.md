# Plan 55 step 2: the fit check, plus the decided unit fixes

Branch `pr/55-fit-check` (worktree `.claude/worktrees/55-fit-check`, on
main 15cd8b9 with all 12 units merged). You are the plan lead. Work the
way `.claude/skills/content-stage/SKILL.md` describes for a `55 unit NN`
stage (fresh `coder-opus` session for the writing, fresh validation
sessions that never grade their own work, content files only through
`pnpm content:build`, plan 55's Owns and its "Rules for every stage"),
but the scope is this brief, not one unit's table.

## A. Apply the decided judgement fixes

Each is an entry in the main checkout's `docs/plans/blocked.md` with a
State line "decided … applied in plan 55's fit check PR". Apply exactly
the decided option as its Options line words it, nothing more:

- 55 unit-02: the note "Put your own country in" back on `c02-3-08`.
- 55 unit-03: C for (1) to (3), A for (4).
- 55 unit-04: C.
- 55 unit-05: B.
- 55 unit-06: B, dialogue line 8 "Aitäh! Head isu!".
- 55 unit-07: B, dialogue line 9 "Ma pean veel natuke õppima." and question 4.
- 55 unit-08: C.
- 55 unit-09: C (u09-1 situation "your student job", a one-line loeng note).
- 55 unit-10: B, "Itaalias on praegu soojem." / "It's warmer in Italy right now."

Not decided, leave as they are: unit 11 and unit 12 judgement entries,
"Terviseks!" (unit 01 entry).

## B. Small review notes from the unit PRs

Fix each only if it is a text or note change inside plan 55's Owns and
needs no new item; otherwise list it in the PR body as left open:

- `c06-1-05`: its hint shows the answer ("euro").
- u06-2 situation still says "don't eat" with no negation card left.
- unit 08: the new genitive example "Liisi korter, Liis's apartment"
  contradicts the unchanged dialogue.
- u09-1 grammar note cites "Ta on pärit Iirimaalt", removed in unit 2.
- `check.py --forms-units`: `c12-2-10` laps has no Forms triple; `c09-2-16`
  arst; any other gap the units left (give the first live card its triple).
- unit 11 grammar notes still use May examples with no live May card.
- unit 12 dialogue "Laupäeval olime rannas.": rand is in no live item.
- u01-3 shadow line "Jah, palun. Ei, aitäh." keeps the removed item's phrase.

## C. The fit check itself (plan 55 step 2)

Run it in a fresh session after A and B, and print every verify of step 2
in the PR body: no lesson situation mentions work, a colleague, a meeting
or children; the nationality and home-country count (Germany at most a
third, at least eight other countries from at least three continents); no
note addresses speakers of one language; every lesson has an item about
university, dorm, shopping, going out or the season; no duplicate
Estonian across lessons; `pnpm tsx scripts/simulate-learner.ts --summary`
shows no profile worse than on main (run it on main 15cd8b9 too). A
failing check that needs only a text fix gets fixed; anything else goes
to blocked.md with `/escalate` (worked around) and the PR goes on.

Also the step 1 checks over all units: `pnpm content:check`,
`pnpm content:build`, `check.py`, `pnpm content:check --shape` (no lesson
above 13 live items; lesson 1 stays at 12, plan 50), the grep.

## End

Commit `fix(content): erasmus fit check and decided unit fixes` (one or
two commits), run `bash scripts/ci-local.sh`, push, open the PR, then end
with `PR: #<n>` and `GATE-READY: <sha>`. Don't run local-gate.sh until
the orchestrator says "your gate turn".
