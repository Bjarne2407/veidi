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

## 04 ui-kit · 2026-09-30 06:40
Question: Spec and round 5 differ on three small sizes: the key badge (`.key`) uses 11 px text and a 6 px radius, and the audio button's "slow" label (`.round`) uses 11 px text. The spec's smallest type step is 0.75rem (12 px) and smallest radius `--r-sm` 12 px.
Options: a) keep the mockup's 11 px / 6 px (HTML wins) and add them to the spec; b) round to the spec scale (12 px text, 12 px radius).
Recommendation: a; they're tiny labels on key caps where 12 px looks heavy. The spec gets a line for them.
State: worked around (a, built from the HTML).

## 04 ui-kit · 2026-09-30 06:40
Question: The kannel's pure note logic is in `src/client/kannel-notes.ts`, next to `src/client/sound.ts` (the only `src/client` path 04 owns), to keep both under the 300-line limit and testable without Web Audio.
Options: a) keep the sibling file; b) fold it back into `sound.ts`.
Recommendation: a. No other plan owns it; plan 14 imports from `sound.ts`.
State: worked around (a).

## 04 ui-kit · 2026-09-30 06:40
Question: `/dev/kit` 404s only when the Worker runs with `DEPLOY_ENV=production`. `src/server/env.ts` defaults it to "local", and nothing sets it for the deployed Worker yet (`wrangler.jsonc` has no such var). Without it, the (static, noindex, data-free) kit page would be public.
Options: a) plan 19 sets `DEPLOY_ENV=production` in the Worker's vars and curls `/dev/kit` for a 404 as part of its deploy check; b) also exclude `src/app/dev/**` from production builds.
Recommendation: a (plan 19 already needs the var for env validation to require the production secrets).
State: open for plan 19; 04 has a unit test for the guard.

## C4 unit-01-ellipsis · 2026-09-30
Question: The unit 1 dialogue has Liis repeat slowly as "Kuidas … läheb?" / "How's … it going?". Is an ellipsis inside a line natural enough as text, and acceptable for the TTS clip?
Options: keep it; write the line plainly ("Kuidas läheb?") and put "slowly" in the English; drop the line.
Recommendation: write it plainly; the ellipsis reads oddly and TTS may pause strangely.
State: worked around (kept as written; C7 reviews it)

## C4 unit-04-dialogue-jump · 2026-09-30
Question: In the unit 4 dialogue Katrin says "Ma lähen nüüd välja" and "Tšau!", then two lines later she is back in the flat introducing Maria, with no line marking the time jump. Is that acceptable, or does it read as a contradiction?
Options: a) split into two short scenes; b) cut the goodbye and have Maria arrive while Katrin is still there; c) keep it.
Recommendation: b, the smallest change; it needs a naturalness check by a native reader.
State: worked around (kept as written; C7 reviews it)

## 15 legal-pwa · 2026-09-30 05:10
Question: The privacy policy and Impressum text are drafts written from `docs/legal.md`; no mockup has legal copy. Does the wording hold?
Options: a) Bjarne reviews both pages before Friday; b) ship as is.
Recommendation: a. `/privacy` has one section per item of the Legal checklist (ids listed in the PR body); `/impressum` shows `{{OPERATOR_NAME}}` etc. until the env values are set.
State: worked around (draft shipped, Bjarne reviews in the morning).

## 15 legal-pwa · 2026-09-30 05:10
Question: Step 4 says noindex "while `signup_mode` is `invite`", but reading `app_settings` from the root layout doesn't work in the Worker yet. First OpenNext can't bundle `pg` ("Could not resolve pg-cloudflare", fixable with `serverExternalPackages` in `next.config.ts`). Then every second request hangs and is cancelled ("the Worker's code had hung"), because `src/server/db/client.ts` keeps one `pg` Pool across requests. Plan 19 swaps the driver. Plan 07's `src/server/access.ts` (reads `signup_mode`) isn't merged either.
Options: a) noindex unconditionally for now (static `robots.ts` disallow + `robots` metadata), and tie it to `signup_mode` once 07 and 19 are in; b) read the DB per request now, breaking every page in the preview until 19; c) wait for 19.
Recommendation: a. The app stays invite-only until after the beta, so the result is the same; pages stay static. Making it dynamic later: `robots.ts` and the root layout call 07's helper; keep the robots meta in `<head>` (render it in the layout, not via an async `generateMetadata`, which Next 16 streams into `<body>` for browsers and which also pushes the manifest link out of `<head>`).
State: worked around (a). Before switching `signup_mode` to `public`, someone must do the follow-up above, or the site stays noindex.

## 15 legal-pwa · 2026-09-30 05:10
Question: The plan asks for icons and the preview image "exported with a script" but no script path is owned. 15 added `scripts/export-brand-images.ts` (Playwright's Chromium, already a devDependency) and a `brand:export` script in `package.json` so knip sees it as an entry. No dependency added.
Options: a) keep it there; b) move it.
Recommendation: a.

## 13 home-progress-screens · 2026-09-30 10:00
Question: The plan says first visit has "one Start button, disclaimer line", but round 5 screen 1 has Start plus a quiet "I already have progress" and no disclaimer. product.md wants a disclaimer on the first screen, with no fixed wording.
Options: a) follow the HTML (Start + quiet "I already have progress") and add the disclaimer using the settings credit's existing words "Phrases are written with AI help and checked automatically, not by a native speaker."; b) drop the quiet button; c) wait for new copy.
Recommendation: a. The HTML wins (UX5), Start stays the only main action, and the disclaimer reuses agreed copy.
State: worked around (a).

## 13 home-progress-screens · 2026-09-30 10:00
Question: Home's sub line has one mockup wording, "Welcome back. 12 reviews and a new lesson are ready." There is no copy for no new lesson, one review, or nothing due.
Options: a) derive grammatical variants from the same sentence ("12 reviews are ready.", "1 review and a new lesson are ready.", "A new lesson is ready.", plain "Welcome back." when nothing is due); b) wait for copy.
Recommendation: a. Same words, only number and the missing half change.
State: worked around (a).

## 13 home-progress-screens · 2026-09-30 10:20
Question: Home's word of the day in round 5 has one round speaker button. The kit's `AudioButton` (04, `src/components/kit/`, not owned by 13) always renders the play and "slow" pair.
Options: a) use the kit pair as is; b) 04's owner adds a `slow={false}` prop so home can show the single button; c) 13 draws its own single button.
Recommendation: b, as a small follow-up to the kit; until then a.
State: worked around (a).

## 13 home-progress-screens · 2026-09-30 10:40
Question: The summary's streak line "Today's petal. 3 more for a full week." has no wording for the seventh petal (week complete).
Options: a) "Today's petal." alone; b) new copy for a full week, e.g. a line about the full flower.
Recommendation: b is nicer but is a copy decision; a until Bjarne writes it.
State: worked around (a).

## 13 home-progress-screens · 2026-09-30 11:00
Question: Round 5 shows an active unit as "Unit 4, 60% steady" and on day one as "Unit 1, just started" (5%). Where does one switch to the other?
Options: a) under 10% steady reads "just started"; b) only at 0%; c) another threshold.
Recommendation: a. It matches both mockup rows. One constant in `src/components/progress/progress-copy.ts`.
State: worked around (a).

## 13 home-progress-screens · 2026-09-30 11:20
Question: The iPhone install sheet needs a controlled `open` (the app decides when to show it), but the kit's `Sheet` (`src/components/ui/sheet.tsx`, 04) opens only from its own trigger.
Options: a) 13 builds `install-sheet.tsx` on `@base-ui/react/dialog` (already a dependency) with the Sheet's classes copied; b) 04's owner adds `open`/`onOpenChange` to `Sheet` and 13 switches to it.
Recommendation: b as a follow-up; one file changes in 13.
State: worked around (a).
