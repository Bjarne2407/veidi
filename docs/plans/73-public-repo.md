# 73 public-repo

Wave 22 · depends on 72 merged · lane `harness` · branch `pr/73-public-repo` · lead: the main session with Bjarne (docs only, no coder)

## Goal

Bjarne's decisions of 2026-12-01 to 2026-12-03: the repo becomes a public
reference project for his agentic engineering workflow, under MIT for code
and all content. Bjarne switches the visibility himself; the app stays
invite-only and is shut down at the end of January 2027.

This plan gets the repo ready for that:

- The five provider PDFs in `docs/legal/agreements/` leave the tree (the
  history is not rewritten). On 2026-12-03 Bjarne also took the launch
  paperwork out: `docs/legal.md`, `docs/legal/` and `docs/product.md`.
  `docs/standards.md` stays, because the frozen contracts cite it.
- `LICENSE` (MIT, 2026, Bjarne Lass).
- A short `README.md` for visitors: the story, how it was built, the
  numbers, what was learned, the stack in two sentences, status, license
  and credits. A separate `docs/retro.md` was drafted and dropped
  (Bjarne, 2026-12-03); the README is the one place for the learnings.
- Status lines brought up to date, and the build logs marked closed.

Not part of this plan: visibility, deploys, releases, Cloudflare, Neon or
Brevo; any code change.

## Owns

- `README.md`, `LICENSE`, `docs/readme/**` (banner and
  screenshots).
- `docs/legal.md`, `docs/legal/**`, `docs/product.md` (removed), and the
  links to them in `docs/decisions.md` and `docs/standards.md`.
- Comment-only: `src/server/env.ts`, `eslint/veidi-plugin.mjs`,
  `.env.example` and the A1 line in `CLAUDE.md`; the old app's local path
  in `docs/plans/01-srs.md`, `docs/plans/C-content.md` and
  `.claude/rules/domain.md` (Bjarne, 2026-12-03).
- Status and closing lines in `docs/README.md`, the status note of
  `docs/audits/2026-10-01-security.md`,
  `docs/plans/README.md`, `docs/plans/blocked.md`, and row E1 of
  `docs/decisions.md` (plus the rows that still say the repo is private).
- Off limits: everything else under `src/**`, `e2e/**`, `scripts/**`,
  `content/**`, `public/**`, `.claude/**`.

## Steps

1. Agreements and launch paperwork. Delete the five PDFs, then
   `docs/legal.md`, `docs/legal/` and `docs/product.md`; repoint every
   link to them. → verify: `git ls-files docs/legal docs/legal.md
   docs/product.md` prints nothing, and the link check finds no link to
   them.
2. License. → verify: `LICENSE` is the MIT text with "2026 Bjarne Lass".
3. Status. Every doc that describes the beta as upcoming says what is
   true now; blocked.md opens with "Log closed on <date>" and lists the
   401 cookie follow-up from plan 71 as a known issue; E1 says public.
   → verify: `rg -n "Beta on Fri|private for good" docs` prints nothing.
4. Open items. The security findings left open for the beta are named in
   the audit's status note. → verify: the note names R11, R21 and CF-09.
5. Images. Banner and social preview (1280 × 640) in the Bjarne Lass v6
   style, ground "night", rendered in Bjarne's own studio repo;
   three phone screenshots (home, an exercise, progress) from
   `pnpm preview` with test data. → verify: Bjarne has seen every image;
   no real user data on them.
6. README. → verify: a link check of every relative link in the tracked
   Markdown finds none missing; every number comes from a
   command shown in the PR body.

## Commits

1. `docs(legal): agreements link to the providers instead of copies`
2. `docs(harness): MIT license`
3. `docs(harness): status after the beta, build logs closed`
4. `docs(harness): open items named in the audit`
5. `docs(harness): readme for visitors`

## Done when

Every verify above holds, gitleaks over the whole history finds no leaks,
the head commit carries `local-gate`, and Bjarne has read the README and
the retro in the PR before the merge.
