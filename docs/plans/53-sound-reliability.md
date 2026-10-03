# 53 sound-reliability

Wave 12 · depends on nothing · lane `client` · branch `pr/53-sound-reliability` · coder `sonnet`

## Goal

Bjarne on 2026-10-03: in a lesson the right-answer sound is sometimes
missing and sometimes sounds play at random, worst on the listening cards.
A read of the code (same day) found no React-level double fire. Every
answer sound goes once, synchronously, through `kannel` in
`src/client/sound.ts`. Two code bugs in how that module drives Web Audio
fit the symptoms:

- `context()` resumes the `AudioContext` only when its state is
  `"suspended"` (`sound.ts`, `context()`). Safari also has a non-standard
  `"interrupted"` state (another audio element took over, the app went to
  the background). It is never resumed, and a pluck asked for meanwhile
  is started at `currentTime` on a frozen clock. Nothing plays at answer
  time, then the queued plucks sound together once the context runs
  again. The listening cards play word clips, so they hit it most.
- The session unlocks audio on `pointerdown` and `keydown`
  (`src/app/session/session-shell.tsx`). On touch screens Safari and Chrome
  count only `pointerup`, `touchend` and `click` as the gesture that may
  start audio, so the first context can stay suspended. The first sound
  can then be late or missing.

Decided by Bjarne on 2026-10-03:

- The silent switch stays as it is. The plucks follow the iPhone's silent
  mode and the word clips don't. No `navigator.audioSession` change, and
  no hint copy.
- The Settings "Sounds" switch mutes the feedback sounds only (the
  kannel), not the word clips or the penguin's speech. That is already
  how it works: `Learner` calls `useDeviceSettings()`, which pushes
  `sounds` into `setSoundEnabled`. This plan adds the test that pins it
  and changes nothing in that path.
- A13 holds: the plucks stay Web Audio, no audio files.

Not part of this plan: word clip preloading (`use-clip.ts`), the silent
switch, `session-controller.ts` (plans 49 to 51), `session-loop.tsx`
(plan 51), any copy.

## Owns

- `src/client/sound.ts` and `src/client/sound.test.ts`.
- `src/client/use-device-settings.test.tsx` (new).
- `src/app/session/session-shell.tsx`: only the gesture handlers on the
  root `div`. Plan 54 owns the rest of that file. If 54 is open, this
  plan merges first and 54 rebases.
- `src/app/session/session-shell.test.tsx` (new).

## Read first

- `src/client/sound.ts` whole and `src/client/sound.test.ts` (the
  `fakeAudio` helper).
- `src/client/use-device-settings.ts`, `src/app/_learner/learner.tsx`
  (where the Sounds switch reaches the kannel).
- `src/app/session/session-shell.tsx`, `src/app/session/session-loop.tsx`
  (where `kannel.unlock` is passed in; don't edit it).
- `docs/design/spec.md` "Round 6 feel", the sound bullets; `docs/decisions.md` A13.
- `.claude/rules/` for `src/client`.

## Steps

1. Resume from any state that isn't running. `context()` calls `resume()`
   whenever the state is not `"running"` and not `"closed"`, so it covers
   `"suspended"` and Safari's `"interrupted"`. A `"closed"` context is
   dropped and a new one made on the next play → verify: `sound.test.ts`
   cases for `"interrupted"` (resume is called), `"closed"` (a second
   context is created) and `"running"` (resume isn't called). The existing
   suspended case still passes.

2. No pluck plays late. A pluck asked for while the context isn't running
   is not handed to `source.start` on the frozen clock. It waits for the
   `resume()` it triggered. If that resolves within 150 ms
   (`LATE_MS`, a named constant with a comment), the pluck starts then,
   at the context's new `currentTime` plus its own `when`. Otherwise it's
   dropped and logged once through `warn`. A chord or flower drop keeps
   its notes' spacing. A running context plays at once, as today → verify:
   `sound.test.ts` with a fake whose `resume` resolves after 50 ms (the
   pluck starts once, after it), after 500 ms (nothing starts, ever, even
   once it resolves) and never (nothing starts). Fake timers, no real
   waits. The existing playback tests pass unchanged.

3. Unlock on the gesture browsers accept. `SessionShell` also calls
   `onGesture` on `pointerup` and `click` (capture). It keeps `pointerdown`
   and `keydown`. `unlock` is idempotent: a running context isn't resumed
   again → verify: a new `session-shell.test.tsx` fires pointerdown,
   pointerup, click and keydown on a child and counts `onGesture` per
   event. `sound.test.ts` calls unlock three times on a running context
   and sees no `resume`.

4. The Sounds switch is pinned. A new `use-device-settings.test.tsx`:
   with `sounds: false` saved under `DEVICE_SETTINGS_KEY`, rendering a
   component that calls `useDeviceSettings()` turns the kannel off (an
   answer plays nothing on a `fakeAudio`). `update({ sounds: true })`
   turns it back on. The word clips aren't touched by the switch: no
   `HTMLMediaElement` is muted or paused by it → verify:
   `pnpm test src/client/use-device-settings.test.tsx` passes.

## Done when

- `pnpm test` and `pnpm test:cov` pass and keep the client floor.
- A pluck never starts on a context that isn't running, and none plays
  more than `LATE_MS` after it was asked for (steps 1 and 2).
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`) and the review has no blocking findings.

## Commits

1. `fix(client): the kannel resumes from interrupted and replaces a closed context`
2. `fix(client): a pluck waits for its resume or is dropped, never played late`
3. `fix(app): the session unlocks audio on pointerup and click`
4. `test(client): the Sounds switch mutes the kannel and nothing else`

PR title: `fix(client): feedback sounds play on time or not at all`.
