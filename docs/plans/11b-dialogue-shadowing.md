# 11b dialogue-shadowing

Wave 2 · depends on 11 · lane `ui` · branch `pr/11b-dialogue-shadowing` · coder `sonnet`

## Goal

The listening quiz and the shadowing step that were cut from 11, as
presentational components driven by props, exactly as Bjarne decided in
`docs/plans/blocked.md` (the two `11 exercise-screens · 2026-09-30 05:58`
entries for Step 6 and Step 7, and the 06:21 split). Not wired to the
planner: plan 14 does that. Must be merged before 14 starts.

## Owns

New files only in `src/components/exercise/` (components, demos, tests)
and `src/components/exercise/__fixtures__/`. Existing 11 files are
imported, not changed. `/dev/screens/page.tsx` is not owned: if the
design lens needs the new screens there, escalate.

## Read first

- The Step 6 and Step 7 State lines in `docs/plans/blocked.md`: they are
  the spec, copy included, word for word.
- `docs/plans/11-exercise-screens.md` and the components it built:
  `dialogue-card.tsx` (the round-5 dialogue screen, reuse it as the
  transcript), `sound-option.tsx` / `sound-drill-card.tsx` (option cards,
  right in cornflower, wrong marked), `use-play-all.ts`, `phrase-row.tsx`
  and the kit audio pair.
- `src/contracts/activity.ts` (`DialogueActivity`), `content.ts`,
  `events.ts` (`dialogue` event: `score`, `of`).
- The old app's flow, for behaviour (not look), below.

Old app, `learn-estonian/app/main.mjs`:

```js
async function doDialogue(d, unit) {
  const playAll = async () => { /* plays every line, 350 ms apart, stops if the screen changed */ };
  view(`Listening · unit ${unit} · ${d.title}
    <p>Listen to the whole conversation. Don't read along: the text comes after the questions.</p>
    [▶ Play conversation]   [To the questions]`);
  playAll();                                  // autoplays
  await clicked("#go"); pause();
  let score = 0;
  for (const [i, q] of d.questions.entries()) {
    view(`Question ${i + 1} of ${d.questions.length}
      ${q.q}
      ${q.options as buttons}
      [▶ Hear it again]   [Next] (disabled)`);
    // first pick counts: score++ if right; mark the right option, and the
    // picked one as wrong if it was wrong; enable and focus Next
  }
  pause();
  recordDialogue(d.id, score, d.questions.length);
  view(`Transcript · ${score} of ${d.questions.length} right
    ${lines with who, et, en, ▶ per line}   [Continue]`);
}

async function doShadow() {
  // up to 2 shadow lines from today's lessons; else one random seen item
  for (const line of lines) {
    view(`Shadowing · speak along with the audio, three times
      ${line}
      <p class="note">Copy the melody and the long sounds, not only the words. Start slow, then normal speed.</p>
      ${audio pair}   [Done]`);
    play(line, slow);                         // autoplays slow
  }
}
```

## Steps

1. Listening quiz: listen screen (copy from Step 6, "Play conversation"
   autoplays via props, "To the questions"), then one screen per
   question ("Question N of M", question, option cards, "Hear it again",
   "Next" enabled after the first pick, only the first pick counts),
   then the transcript via the existing dialogue card with the score line
   "N of M right" and "Continue". `onDone({ score, of })` is called on
   Continue; the caller records the `dialogue` event → verify: tests for
   autoplay on mount, Next disabled until a pick, second pick ignored,
   right/wrong marking, score passed to `onDone`, audio buttons have
   accessible names.
2. Shadowing card: takes one `line` (Estonian text plus its audio) and
   `onDone`; label, line, note and "Done" as in Step 7; the kit audio
   pair autoplays slow; no recording. Choosing the lines (up to 2
   `Lesson.shadow`, fallback one seen item) is plan 14's job → verify:
   tests for copy, slow autoplay, Done calls `onDone`.
3. Demo components with fixtures for every state, light and dark →
   verify: Playwright screenshot at 375 px of each state attached to the
   PR (render the demos in a test page or component test; don't edit
   `/dev/screens`).

## Commits

`feat(ui): listening quiz` · `feat(ui): shadowing card` ·
`test(ui): listening and shadowing demos`.

## Done when

- The Estonian text is the largest element on the shadowing card and on
  the question screens where Estonian is shown.
- No component imports from `src/domain`, `src/client` or `src/server`.
- Copy matches the Step 6 and Step 7 State lines exactly.
