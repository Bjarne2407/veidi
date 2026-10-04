# 63 ci-lint-memory

Wave 13 · depends on nothing · lane `harness` · branch `pr/63-ci-lint-memory` · coder `sonnet`

## Goal

The hosted `ci` job passes its eslint step again, so `scripts/release.sh`
can release. Bjarne asked for it on 2026-10-04.

The release check on d3e199d (run 37187706837, tag
`release-check-d3e199d`) failed in `pnpm lint`: node ran out of heap
("Ineffective mark-compacts near heap limit", exit 134) after about
110 s at about 2 GB. The `e2e` job passed. The last green release check,
7d2162d on 2026-10-02, had a `src/generated/content.ts` of about 100 KB;
today it is about 600 KB (the twelve Erasmus units), one `as const`
literal with a `DeepReadonly` type that typed linting
(`projectService: true`) has to check for every file that imports it.
That is the suspect, not yet measured. The local gate passes because
node's default heap on this Mac is larger than on the runner.

Not part of this plan: the content itself, the shape of `Content` in
`src/contracts/`, any lint rule.

## Owns

- `.github/workflows/ci.yml`: the eslint step only.
- `scripts/content/emit.ts` (the `as const satisfies …` lines it writes)
  and `scripts/content/emit*.test.ts`, only if step 2 picks fix B, and the
  regenerated `src/generated/content.ts` that follows (`pnpm content:build`).
- `package.json`: the `lint` script line only, only if step 2 picks fix C.

Off limits: `src/contracts/**`, `content/**`, `eslint.config.mjs` rules,
everything 61 owns, everything else.

## Read first

- `.github/workflows/ci.yml` (the eslint step, `runs-on`), `eslint.config.mjs`
  (the typed block, `projectService`), `package.json` (`lint`).
- `scripts/content/emit.ts`, `emit.test.ts`, `emit.typecheck.test.ts`, and
  the lines of `src/generated/content.ts` that end a literal
  (`grep -n 'as const' src/generated/content.ts`).
- `gh run view 37187706837 --log-failed`.

## Steps

1. Measure. On this branch, run `pnpm lint` three ways and record peak
   memory with `/usr/bin/time -l`: as is; with
   `NODE_OPTIONS=--max-old-space-size=2048` (the runner's limit, it should
   fail like CI); and the second again with `src/generated/content.ts`
   replaced by the 7d2162d version (restore it afterwards). Write the three
   numbers in the PR body.
   → verify: the 2048 run reproduces the out-of-memory error, or the PR
   body says it doesn't and what else was found.
2. Fix, the smallest that passes with headroom under the runner's limit:
   - A, if step 1 shows the generated file is not the cause or B fails:
     set `NODE_OPTIONS: --max-old-space-size=<n>` on the eslint step in
     `ci.yml`, with `n` at most 5120 (the runner has 7 GB, other steps run
     after it). Comment the step with the measured peak.
   - B, preferred if step 1 points at the generated file: have
     `emit.ts` write the literal with a cheaper type (for example a
     plain annotation `export const content: DeepReadonly<Content> = …`
     instead of `as const satisfies DeepReadonly<Content>`), so typed lint
     no longer infers the whole literal. Every import of `content` must
     still typecheck without changes outside the owned files; if one needs
     a change, use A instead.
   - C, only if A alone can't hold it: the same heap flag in the `lint`
     script so local and hosted runs match.
   → verify: `NODE_OPTIONS=--max-old-space-size=2048 pnpm lint` passes
   locally (B), or the measured peak sits at least 1 GB under `n` (A);
   `pnpm typecheck`, `pnpm test` green.
3. Hosted proof. Push the branch and run
   `gh workflow run ci.yml --ref pr/63-ci-lint-memory` from the main
   checkout (this plan's verify says so), wait for it.
   → verify: the hosted `ci` job's eslint step is green; link the run in
   the PR body.

## Done when

The hosted `ci` run on the branch is green, the PR body has the three
measurements and the chosen fix, and `bash scripts/local-gate.sh` is
green on the head.
