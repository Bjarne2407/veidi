# Blocked

Questions the overnight run could not decide. Newest at the bottom. Format:

```
## NN slug · YYYY-MM-DD HH:MM
Question: …
Options: …
Recommendation: …
State: plan paused | worked around (how)
```

## 04 ui-kit · 2026-09-30 03:50
Question: The font (step 2) has to be applied on `<html>` in `src/app/layout.tsx`, which 04 doesn't own (15 owns the root metadata there).
Options: a) 04 adds the import and `className` on `<html>` only; b) leave the font unapplied until 15.
Recommendation: a. Two lines, no overlap with the metadata 15 owns.
State: worked around (a); 15 should keep the `className` when it edits the file.

## 04 ui-kit · 2026-09-30 04:10
Question: `--ink-3` (hints, placeholders, labels, footer links) is below WCAG AA 4.5:1 for normal text: light #7C8599 is 3.41 on `--paper`, 3.17 on `--paper-2`; dark #737E95 is 4.26 and 3.80. Axe flags every `--ink-3` text on `/dev/kit` (first: the word-tile hint "Tap the words in order").
Options: a) keep the spec values and accept the axe findings; b) darken/lighten `--ink-3` to the nearest same-hue value that passes on both paper and paper-2: light #616C83 (4.87 / 4.52), dark #818BA0 (5.06 / 4.52); c) use `--ink-2` for text and keep `--ink-3` for non-text only.
Recommendation: b. One token change, the look barely moves, and every screen passes AA.
State: worked around: 04 builds with the spec's `--ink-3`; the kit's axe report lists only these contrast findings until this is decided. Changing it later is one line per theme in `src/app/globals.css`.

## 04 ui-kit · 2026-09-30 05:00
Question: The living penguin is a button when tappable and needs an accessible name. The mockups have none (the penguin is unnamed, see spec "Still open").
Options: a) "Penguin"; b) something that says what a tap does, e.g. "Penguin, tap for a word"; c) wait for the beta group's name.
Recommendation: a for now; switch to the name once the beta group picks one. It's one default prop in `src/components/kit/live-penguin.tsx` (callers can pass `title`).
State: worked around (a).

## 04 ui-kit · 2026-09-30 05:40
Question: "Done when" asks `/dev/kit` to show every component in the spec's Components table (26), but the steps list only the shared primitives, and most of the rest are screen parts that plans 08, 11, 12, 13 and 15 build (top bar, answer box, feedback sheet, code input, chips, stats row, footer links…).
Options: a) 04 builds all 26 in `src/components/kit` (takes steps from 08/11/12/13/15); b) 04 builds the steps' primitives plus the small shared ones nobody owns (Wordmark, Streak badge, Key badge); the kit page lists the rest with the plan that builds them.
Recommendation: b. No plan's work moves, and each screen plan still composes from the kit.
State: worked around (b).
