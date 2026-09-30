# 24 ui-pass

Wave 7 · depends on 22, 23 · lane `ui` · branch `pr/24-ui-pass` · coder `sonnet`

## Goal

Everything that's built but never shown gets wired in, the credit and
disclaimer read the same everywhere (P16), the summary gets its flight
and chord, and then one lead walks every Beta screen against the mockups
and fixes what's visibly off. Bjarne: "it looks really good", now make
it match.

## Owns

`src/components/**`, `src/app/**/*.tsx` and `src/app/not-found.tsx`
(new). Not the admin pages (16, 17) or the API routes; those stay with
their plans even while this glob matches them.

## Read first

- `docs/design/spec.md`, `docs/design/mockups/round-5.html` (Beta
  screens) and `round-6.html` (feel). The HTML wins over the spec (UX5).
- `docs/decisions.md` P11, P16, UX1–UX7.
- blocked.md "14 bud flight and end chord", "04 ui-kit" and
  "13 home-progress-screens" entries.

## Steps

1. Wire what's built (each gets a test that it renders where it
   belongs):
   - plan 15's `Footer` on every page that has a footer in the mockups,
     or delete it and say so in the PR if the mockups have none;
   - the loading skeleton while learner routes load (not `null`);
   - `src/app/not-found.tsx` with the "Seda lehte pole" screen;
   - the offline pill in the exercise top bar (`navigator.onLine`);
   - the iPhone install sheet where the mockup places it;
   - the living penguin's tap-to-talk (`words`/`onTap`) and the five-tap
     flower drop on first visit and home;
   - Impressum and Privacy links on first visit and `/closed`
   → verify: component tests; axe clean on each screen.
2. Credit and disclaimer (P16), one wording from a single constant:
   first visit (disclaimer), home and progress footers (both), Settings >
   About (both, with the version) → verify: `grep -rn "Neurokõne" src`
   shows the constant and its uses only; tests.
3. Bud flight and end chord: `FlowerMeter` exposes the bud's rect, the
   summary flies the bud into the streak and plays the end chord; reduced
   motion skips the flight → verify: component test with reduced motion
   on and off.
4. Mockup pass: screenshot every Beta screen at 375 × 812 in light and
   dark (`pnpm dev`, Playwright Chromium, a script under the scratchpad,
   not committed), compare with the matching round-5 screen, fix visible
   deviations (spacing, sizes, colours, alignment, copy that differs from
   the mockup). Save the final PNGs to
   `<main checkout>/.claude/review-assets/<pr>/` for the design lens.
   Anything that isn't a clear match to the mockup (new copy, a layout
   the mockup doesn't show) goes to `/escalate`, not into the PR →
   verify: before/after list in the PR body, one line per fix.

## Done when

- No component that a Beta screen needs is only used by `/dev` pages.
- One credit and disclaimer wording in four places.
- Screenshots of every Beta screen are in the review-assets folder.

## Commits

`feat(ui): wire footer, skeleton, not-found, offline pill and install
sheet` · `feat(ui): penguin tap-to-talk and flower drop` · `feat(ui):
one credit and disclaimer` · `feat(ui): bud flight and end chord` ·
`fix(ui): match the round-5 mockups`.
