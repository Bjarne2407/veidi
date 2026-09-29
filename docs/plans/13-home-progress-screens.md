# 13 home-progress-screens

Wave 3 · depends on 04 · lane `ui` · branch `pr/13-home-progress-screens` · coder `sonnet`

## Goal

First visit, home, session summary, progress page and settings as
presentational components against fixtures. Wiring to real state is 14.

## Owns

`src/components/home/**`, `src/components/summary/**`,
`src/components/progress/**`, `src/components/settings/**`, additions to
`src/app/dev/screens/` in a separate file `home.tsx` (11 owns `page.tsx`).

## Read first

- `docs/design/spec.md`, `docs/design/mockups/round-5.html` screens 1, 2, 10, 11 and the
  Beta items (settings, loading, offline, empty,
  not-found, iPhone install sheet, summary bloom and count-up, word of the
  day on home).
- `docs/design/mockups/round-6.html`: the bud's flight from the meter into the streak
  flower on the summary, the four-note chord.
- `docs/product.md` Milestones (first visit, session end, progress page).

## Steps

1. First visit: welcome, one "Start" button, disclaimer line →
   verify: component test.
2. Home: streak flower, minutes picker 5/10/15/open (default 10,
   remembered via a prop callback), start, due count → verify: test.
3. Summary: shadowing done, streak, what you did, count-up and bloom,
   "come back tomorrow", quiet "Veidi veel?" keep-going → verify: test,
   reduced motion respected.
4. Progress: streak, phrases learned, coverage by unit, weakest skills →
   verify: test with fixture stats, empty state for a new user.
5. Settings (usual length, sounds, auto-play, vibration, theme, account,
   download my data, delete my account, about, version, credits), loading
   skeleton, not-found, iPhone install sheet → verify: tests.
6. Summary flight: the bud flies from the meter position into the streak
   flower and lands with `bloom`, the day count pops; skipped with reduced
   motion → verify: test that reduced motion updates in place.

## Commits

`feat(ui): first visit` · `feat(ui): home` · `feat(ui): session summary`
· `feat(ui): progress page` · `feat(ui): settings and states` ·
`feat(ui): summary flight`.

## Done when

Screenshots of each at 375 px, light and dark, attached for the design
lens.
