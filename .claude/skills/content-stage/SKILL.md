---
name: content-stage
description: Plan lead for one stage of the Veidi content lane (C1–C9 in docs/plans/C-content.md), including C9 fix PRs. One worktree per stage, fresh subagent sessions per unit and per validation check, so validation never grades its own work.
argument-hint: "<stage, e.g. C4, or a C9 form: C9a, C9b note-check, C9b unit 05, C9c unit 10, C9d, C9 fix>"
---

# Content stage $ARGUMENTS

## Arguments

For C1 to C8 the argument is the section name (`C4`). For C9 and plan 55
the branch must be the one below (`git branch --show-current`). If it is another one,
reply `BLOCKED:` with both branch names and stop.

| Argument         | Branch                                                   |
| ---------------- | -------------------------------------------------------- |
| `C9a`            | `pr/C9-a-structure`                                      |
| `C9b note-check` | `pr/C9-b-note-check` (step 0 of C9b)                     |
| `C9b unit NN`    | `pr/C9-b-unit-NN`                                        |
| `C9c unit NN`    | `pr/C9-c-unit-NN`                                        |
| `C9d`            | `pr/C9-d-validation`                                     |
| `C9 fix`         | `pr/C9-fix-<slug>` (the night's was `pr/C9-fix-decided`) |
| `55a`            | `pr/55-a-docs`                                           |
| `55 unit NN`     | `pr/55-unit-NN`                                          |

NN is the two-digit unit. The word `unit` may be left out (`C9b 05` is
`pr/C9-b-unit-05`).

## Steps

1. Read `CLAUDE.md`, `docs/content.md` and "Rules for every stage" in
   `docs/plans/C-content.md`. They are binding. Then the `$ARGUMENTS`
   section. For C9 that is the C9 introduction, "Shared rules for C9" and
   the stage's subsection; a unit lead also reads its unit's budget row.
   For `55a` and `55 unit NN` it is `docs/plans/55-erasmus-content.md`
   instead: all of it, then its step 0 (`55a`) or step 1 and the unit's
   section. Plan 55's grep is the one in "Rules for every stage"
   (`bjarne` and `hamburg` only); it replaces the grep of step 4.
2. Read only the inputs your stage lists (the previous stage's output
   file, the unit format in `src/contracts/content.ts`, old units where
   listed). Never read another stage's reasoning or PR discussion.
3. Delegate the writing: `coder` for C1–C3, `coder-opus` for C4–C7 and C9,
   a `general-purpose` Opus agent for C8 (it needs web search), run from
   the main checkout as its section says. One fresh subagent call per
   unit (C4–C6, C9b, C9c) or per validation check (C7), handed only the
   inputs above. Don't pass your own reasoning along.
4. After each unit or check, run the stage's verify yourself:
   `pnpm content:check` / `pnpm content:build`, the stage's script, and
   `grep -ri "bjarne\|german\|saksa\|hamburg" content/ | grep -v '^content/pipeline/validation\.md:'` (must be clean).
   C9's verify list is the one in "Shared rules for C9" and in the stage's
   own "→ verify" paragraph. Commit per unit: `feat(content): unit NN <title>`;
   C9b and C9c unit commits are `feat(content): unit NN recycling and chunks`.
5. C7 records findings only, never fixes them. C9d does the same.
6. A naturalness judgement call ("grammatical but odd") → `/escalate`.
7. Finish like `/implement-plan`: show the stage's verify output as
   evidence; run `bash scripts/ci-local.sh` and fix until it prints
   `ci-local: all green`; `git push -u origin pr/<slug>`; `gh pr create`
   with a `--body-file`; then `bash scripts/local-gate.sh` on the pushed
   head (red → fix, commit, push, run it again). The last line is
   `PR: #<number>`.

## C9: who does what

- The writing goes to `coder-opus`, one fresh call per unit.
- Validation, and C9a's step 7 check, go to a fresh `general-purpose` Opus
  session. It gets only the inputs the section lists, never the coder's
  reasoning.
- C9d's verbatim sessions run from the main checkout, as C8's do. C9d
  records findings only, like C7.

## C9: the venv

`check.py` and `run-fixtures.sh` need the Python venv at
`scripts/content/morph/.venv`. It is needed for C7, the C9b note check,
every C9b and C9c unit, and a fix PR whose validation rechecks morphology.
Make it once per worktree, from `scripts/content/morph/`, with the setup
line of `check.py`:

```
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
```

It lives in the worktree, is gitignored and is ignored by eslint and
prettier, so it stays in place for `ci-local.sh` and the gate. Never move
it aside or commit it. Without it `run-fixtures.sh` exits 2.

## C9: the rerun line

After any change to a unit that already has a validation pass (a review
fix, a fix PR), a fresh validation session that wrote neither the content
nor an earlier pass rechecks the changed fields. It adds one line to that
unit's C9 section in `content/pipeline/validation.md`, starting
`- rerun YYYY-MM-DD · scope: <the changed fields>`, followed by what was
checked and the findings.

## C9: fix PRs (`C9 fix`)

A fix PR follows the State lines the orchestrator names and makes no
decision. The orchestrator's message names the blocked.md entries whose
State lines are the spec (read the main checkout's copy) and the
`fix(content): …` commit message. Without them, reply
`BLOCKED: C9 fix needs the decided entries` and stop.

Change only what those State lines name, with a fresh `coder-opus`
session, then add a rerun line per changed unit (above). The rules are in
"Shared rules for C9" and in the rule of C9a's step 5 (after C9a no C9 PR
moves a live item to another lesson), as `C-content.md` words them. Where
a named State line departs from one of them, the State line wins, as in
`/implement-plan`'s Start 2, and the PR body names the rule and the entry.
Example: "orchestrator morning decisions", item 1, deletes `c01-3-07`
outright because nothing is deployed, where the shared rule says an item
id never disappears.
