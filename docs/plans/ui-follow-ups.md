# ui-follow-ups

Wave 2 · depends on 11b · lane `ui` · branch `pr/ui-follow-ups` · coder `sonnet`

## Goal

The small design fixes Bjarne decided for the kit and screens that 04, 11,
11b and 13 built, plus the American English sweep of screen text (P14).
Each step's spec is a decided State line in `docs/plans/blocked.md`,
quoted below word for word. Nothing else in those entries changes: they
stay as built.

## Owns

`src/app/globals.css` (the `--ink-3` tokens only), `src/components/kit/**`,
`src/components/exercise/**`, `src/components/home/**` (or wherever the
home word of the day and install sheet live), and user-visible English
strings in `src/components/**` and `src/app/**` for the sweep. No changes
to `content/`, `src/domain`, `src/server`, `src/contracts`.

## Decisions (quoted)

- D1, 04 ui-kit · 04:10: "decided: b, light #616C83, dark #818BA0 (checked:
  4.86/4.51 and 5.08/4.53), in the UI follow-up PR."
- D2, 11 exercise-screens · 05:58: "decided: B, tiles and the typed answer
  at --t-2xl on the exercise cards, intro and dialogue titles as mocked,
  in the UI follow-up PR."
- D7a, 13 home-progress-screens · 10:20: "decided: b, `slow={false}` on
  AudioButton in the UI follow-up PR; home switches to it there."
- D7b, 13 home-progress-screens · 11:20: "decided: b, controlled
  open/onOpenChange on Sheet and install-sheet switches to it, in the UI
  follow-up PR."
- D7c, 11 exercise-screens · 07:10: "TileTray `state` in the UI follow-up
  PR if time allows before Friday, else after." (Round 5: the word-tile
  sentence box turns cornflower on right and red with a nudge on wrong.)
- C1, 11 exercise-screens · 05:58 ('1 minute'): "decided: A, "You're 1 minute in." for 1; built in the UI follow-up PR."
- C2, 13 home-progress-screens (seventh petal): "decided: b, the full-week line is "Täis nädal! A whole week, a whole flower."; built in the UI follow-up PR."
- P14 (decisions.md): American English, spelling and word choice, for all
  app text. 11 · 05:58: "Practise these" becomes "Practice these".
  Mockup wording still wins (UX5) except for spelling and word choice.

## Steps

1. D1: `--ink-3` light `#616C83`, dark `#818BA0` in `globals.css` → verify:
   grep shows both values; contrast numbers from the decision in the
   commit body.
2. D2: word tiles and the typed answer on exercise cards use `--t-2xl` →
   verify: component tests assert the class on tiles and the typing input;
   the Estonian text is still the largest element on those cards.
3. D7a: `AudioButton` gets `slow?: boolean` (default keeps today's
   behavior); home's word of the day passes `slow={false}` → verify: test
   that no slow button renders with `slow={false}`, and that the default
   is unchanged.
4. D7b: `Sheet` accepts controlled `open`/`onOpenChange` (uncontrolled
   still works); install-sheet uses it → verify: tests for both modes and
   for install-sheet opening and closing.
5. P14 sweep: every user-visible British spelling or word in screen text,
   aria-labels and demo fixtures becomes American ("Practise these" →
   "Practice these", colour → color, …). Code identifiers and comments may
   stay → verify: `grep -rniE "practis|colour|centre|favourite|organis|realis|behaviou|flat\b|mum\b" src/components src/app`
   shows no user-visible hits; tests updated.
6. Copy: the leave-session sheet says "You're 1 minute in." for 1 (plural
   unchanged otherwise); the summary's streak line on the seventh petal is
   "Täis nädal! A whole week, a whole flower." → verify: tests for 1 vs 2
   minutes and for petal 6 vs 7.
7. D7c, only if steps 1–6 are done and green: `TileTray` gets
   `state?: "right" | "wrong"` (cornflower, red with the kit's nudge
   motion under reduced-motion rules); the word-tiles card passes it →
   verify: tests per state. If skipped, say so in the PR body.
8. Screenshots at 375 px, light and dark, of the changed screens, if the
   harness allows attaching them; otherwise list them as not attached.

## Commits

`fix(ui): ink-3 contrast` · `feat(ui): estonian tiles and answer at t-2xl` ·
`feat(ui): audio button without slow` · `feat(ui): controlled sheet` ·
`fix(ui): american english screen text` · `fix(ui): one minute and full week copy` · `feat(ui): tile tray state`.

## Done when

- All quoted decisions are implemented as written; nothing else in those
  entries changed.
- `pnpm typecheck`, `lint`, `test`, `knip` green.
