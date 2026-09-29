# Design brief

You are the design session for the Learn Estonian app. Your job: draft UI
components and screens, iterate on them with Bjarne, and land on a final
look before the app is built. Read `../product.md` first for the product.

## Product in one paragraph

A free phone-first web app (PWA) that teaches Estonian A1 and A2 to English
speakers, first to Erasmus students in Tartu. Short daily sessions (5, 10
or 15 minutes), spaced repetition, an app that adapts to the learner.
Beta with 10–20 friends on Friday 2 Oct 2026, public launch 1–2 weeks later.

## Direction (decided)

- Calm and Nordic: paper off-white background, deep ink blue text, one
  accent in cornflower blue (*rukkilill*, Estonia's national flower).
  Whitespace, quiet motion.
- The Estonian text is the hero of each screen: set large, generous spacing.
  Diacritics (õ ä ö ü š ž) must look good in the chosen typeface.
- Dark mode follows the system. Design both from the start.
- A penguin mascot. Original design, simple enough to work small (icon,
  app icon) and in a few poses (e.g. neutral, happy, encouraging, asleep
  for "come back tomorrow"). It must not resemble Tux, Pingu, Club Penguin
  or Duolingo's owl in style.
- Gamification is welcome long term (streak now; later milestones per unit,
  badges, more for the penguin to do) but it has to fit the calm look.
- Feedback you can feel: a short soft animation on a correct answer, a
  clear but calm one on a wrong answer.
- Not allowed: Duolingo look, University of Tartu or ESN logos, the
  Estonian flag as decoration.

## Screens to draft

The old personal app shows what exists today:
`~/Nordakademie/5-semester-tartu/learn-estonian/index.html` and
`app/main.mjs` (read only, don't edit).

1. First visit: one "Start" button, straight into lesson 1.
2. Home: streak, minutes picker (5 / 10 / 15 / open, default 10), start.
3. New lesson: grammar note, then phrases with audio buttons (normal/slow).
4. Word tiles: build the Estonian sentence by tapping tiles.
5. Typing card (English → Estonian) with a õ ä ö ü button row above the
   keyboard; states: empty, correct, typo ("almost"), wrong with the answer.
6. Fill-the-gap and dictation variants of the card.
7. Sound drill (hear two similar words, pick the one you heard).
8. Dialogue from a finished unit.
9. Save your progress: email field, then 6-digit code.
10. Session summary: streak, what you did, "come back tomorrow", a quiet
    "keep going".
11. Progress page: streak, phrases learned, units with progress, weakest
    skills.
12. Footer / report-a-mistake sheet.

Components: buttons, card, letter bar, audio button, tile, progress meter,
streak, bottom sheet, penguin poses.

## Deliverable

- Everything lives in `design/`. Don't create the Next.js app and don't
  touch files outside `design/`.
- Self-contained HTML (inline CSS/SVG, Google Fonts allowed) that shows the
  screens in phone-sized frames, with a light/dark toggle.
- Colours, type scale, spacing and radii as CSS variables in one place, so
  they map onto Tailwind tokens later.
- Start with 2–3 short variations of the key screens (card, lesson,
  summary) and the penguin, let Bjarne pick, then build out the rest in the
  chosen variant.
- When the look is final, write `DECISIONS.md` (now `docs/design/spec.md`): tokens, typefaces,
  component list, penguin poses, animation notes. That file is the handoff
  to the build.
