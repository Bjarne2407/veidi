# 04 ui-kit

Wave 1 · depends on 00 · lane `ui` · branch `pr/04-ui-kit` · coder `sonnet`

## Goal

The design system in code: tokens from `docs/design/spec.md` as CSS
variables and Tailwind theme, Schibsted Grotesk via `next/font`, shadcn
base components restyled, and Veidi's own components. A `/dev/kit` page
shows every component in light and dark.

## Owns

`src/app/globals.css`, `tailwind` theme config, `src/components/ui/**`,
`src/components/kit/**`, `src/client/sound.ts`, `src/app/dev/kit/page.tsx`.

## Read first

- `docs/design/spec.md` in full.
- `docs/design/mockups/round-5.html`, the reference for every screen. Build only items
  tagged Beta; After beta items are out of scope.
- `docs/design/mockups/round-6.html` and the "Round 6: feel" section of
  `docs/design/spec.md`: living penguin, flower session meter, kannel sounds.

## Steps

1. Tokens: every colour, radius, spacing and type token as CSS variables
   on `:root`, dark values under `prefers-color-scheme` and
   `data-theme` overrides, mapped into the Tailwind theme. The brand colour is `--brand`,
   `--brand-ink`, `--brand-soft` (decision UX6); shadcn's `--accent` is its
   hover tint, mapped to `--brand-soft` → verify: `/dev/kit` swatches
   match the table in `docs/design/spec.md`.
2. Font: Schibsted Grotesk 400–800, Latin Extended, self-hosted by
   `next/font` → verify: no request to a Google host in the network tab of
   `next build && next start`.
3. shadcn base: Button, Sheet (bottom sheet), Dialog, restyled to tokens →
   verify: kit page, keyboard focus visible, axe clean.
4. Veidi components: AudioButton (normal/slow), LetterBar (õ ä ö ü, inserts
   at the caret), WordTile + TileTray, Switch, StreakFlower (petal per
   day), Panel, Penguin (SVG, all Beta poses incl. `cover`) → verify:
   each on the kit page in light and dark at 375 px and 1024 px, with a
   component test for its behaviour (LetterBar caret, tile tap order,
   audio button states).
5. Motion: correct and wrong feedback animations, `bloom`, respecting
   `prefers-reduced-motion`; vibration helper for Android → verify: test
   that reduced motion disables the animation class.
6. Living penguin: `<Penguin pose alive />`, pupils toward a target (glance
   request, caret, pointer, idle), blinks, tap squash with a speech bubble,
   five-tap flower drop; one shared `pointermove` listener and one rAF
   loop, off-screen penguins skipped; reduced motion as in `docs/design/spec.md`
   → verify: component tests with fake timers for blink and target
   priority; the kit page shows it live.
7. FlowerMeter: stem plus 7-petal bud, petals open with progress → verify:
   test for petals at 0, 3/7 and 1.
8. `src/client/sound.ts`: Karplus-Strong kannel in Web Audio (D E F♯ A B,
   D4–A5, rising per right answer in a row, low muted D3 on wrong),
   buffers rendered once, started on first tap, off when the Sounds
   setting is off → verify: unit test of the note sequence logic with
   Web Audio mocked; manual listen on the kit page.

## Commits

`feat(ui): design tokens and theme` · `feat(ui): self-hosted font` ·
`feat(ui): base components` · `feat(ui): audio button and letter bar` ·
`feat(ui): word tiles` · `feat(ui): streak flower, switch, penguin` ·
`feat(ui): feedback motion` · `feat(ui): living penguin` · `feat(ui):
flower meter` · `feat(client): kannel sounds`.

## Done when

- `/dev/kit` shows every component from the component list in
  `docs/design/spec.md`, is `noindex`, and 404s in production.
- Design review lens passes against `docs/design/mockups/round-5.html`.

## Escalate if

`docs/design/spec.md` and the round 5 mockup disagree. The HTML wins per
the spec; build from the HTML and log the difference in
`docs/plans/blocked.md` so the spec gets fixed.
