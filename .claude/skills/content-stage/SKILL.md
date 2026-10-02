---
name: content-stage
description: Plan lead for one stage of the Veidi content lane (C1–C7 in docs/plans/C-content.md). One worktree per stage, fresh subagent sessions per unit and per validation check, so validation never grades its own work.
argument-hint: "<stage, e.g. C4>"
---

# Content stage $ARGUMENTS

1. Read `CLAUDE.md`, `docs/content.md` and the `$ARGUMENTS` section plus
   "Rules for every stage" in `docs/plans/C-content.md`. They are binding.
2. Read only the inputs your stage row lists (the previous stage's output
   file, the unit format in `src/contracts/content.ts`, old units where
   listed). Never read another stage's reasoning or PR discussion.
3. Delegate the writing to `coder-opus` for C4–C7, `coder` for C1–C3 and
   a `general-purpose` Opus agent for C8 (it needs web search), and run C8
   from the main checkout as its section says,
   one fresh subagent call per unit (C4–C6) or per validation check (C7),
   handing it only the inputs above. Don't pass your own reasoning along.
4. After each unit or check, run the stage's verify yourself:
   `pnpm content:check` / `pnpm content:build`, the stage's script, and
   `grep -ri "bjarne\|german\|saksa\|hamburg" content/ | grep -v '^content/pipeline/validation\.md:'` (must be clean).
   Commit per unit: `feat(content): unit NN <title>`.
5. C7 records findings only, never fixes them.
6. A naturalness judgement call ("grammatical but odd") → `/escalate`.
7. Finish like `/implement-plan`: push, `gh pr create`, last line
   `PR: #<number>`.
