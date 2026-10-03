# 52 quiet-e2e

Wave 12 · depends on 45 (merged) · lane `test` · branch `pr/52-quiet-e2e` · coder `sonnet`

## Goal

An e2e run makes no sound on the machine, in any browser project.
Decided by Bjarne on 2026-10-03.

Today `chromium-pixel-7` launches with `--mute-audio`
(`playwright.config.ts`), and `webkit-iphone-15` plays everything out loud.
WebKit has no launch flag for this. The app makes sound three ways, and
the fix covers all three:

- kannel plucks: Web Audio, `src/client/sound.ts`, one shared `AudioContext`;
- word and dialogue clips: `new Audio(src).play()` in
  `src/components/kit/use-clip.ts` and `src/components/exercise/use-play-all.ts`;
- penguin speech: `speechSynthesis.speak` in
  `src/components/kit/speak-estonian.ts`.

The fix lives only in `e2e/`, `playwright.config.ts` and
`eslint.config.mjs`. Nothing under `src/` changes. There's no build flag and
no test code in the production bundle, and the Settings "Sounds" toggle
isn't used (it does nothing today, plan 53 wires it up).

Not part of this plan: the Settings toggle, any sound bug in the app
(plan 53), any test's steps or assertions beyond its import line.

## Owns

- `e2e/fixtures.ts` (new) and `e2e/quiet.test.ts` (new).
- The `import … from "@playwright/test"` line of every `e2e/*.test.ts`,
  and nothing else in those files. Plans 46, 50 and 51 own other lines in
  some of them; the import line is not theirs.
- `playwright.config.ts`: the `--mute-audio` line and its comment.
- `eslint.config.mjs`: one new block for `e2e/**/*.test.ts`.

## Read first

- `playwright.config.ts`, `scripts/e2e.sh` (run e2e only through it).
- `src/client/sound.ts` (how the context is made and resumed),
  `src/components/kit/use-clip.ts`, `src/components/exercise/use-play-all.ts`
  (it waits for each clip's `ended`), `src/components/kit/speak-estonian.ts`.
- `e2e/csp-console.test.ts` (an existing `addInitScript`, it must keep
  working beside the new one) and the tests that open their own context
  (`second-device`, `invite-gate`, `report`, `client-cleanup`).

## Steps

1. The quiet init script. `e2e/fixtures.ts` exports `test` (Playwright's
   `test` extended) and re-exports `expect`. Every browser context a test
   gets has an init script that runs before the app:
   - `HTMLMediaElement.prototype.play` sets `muted = true` on the element,
     then calls the real `play`. Clips still load, play and fire `ended`,
     so the dialogue player keeps going.
   - `AudioContext` (and `webkitAudioContext` if present) is replaced by a
     subclass whose `destination` is a gain node at 0 connected to the real
     destination. The plucks still render, nothing is heard.
   - `speechSynthesis.speak` does not speak. It fires the utterance's
     `end` event on the next task, so nothing that waits for it hangs.
   - Each of the three counts what it silenced on `window.__quiet`
     (`clips`, `contexts`, `speech`), for step 2.

   "Every context" includes the ones a test opens itself with
   `browser.newContext` (second device, invite gate, report, client
   cleanup), not only the default `context` fixture. The fixture covers
   both, so no test needs to remember a helper → verify: `pnpm typecheck`
   and `pnpm lint` are 0.

2. A test that proves it. `e2e/quiet.test.ts` runs in both phone
   projects. In the default context and in a second context from
   `browser.newContext`, it walks into a lesson far enough that a clip,
   a pluck and (where the voice exists) speech are triggered. It then
   asserts from `window.__quiet` that a clip played muted
   (`clips >= 1`, and every played element has `muted === true`), and
   that every `AudioContext` the page made is the quiet one. On a
   machine without an Estonian voice `speech` stays 0, and the test
   doesn't fail on that → verify:
   `bash scripts/e2e.sh e2e/quiet.test.ts` passes on both projects.
   Temporarily commenting out the media part of the init script makes it
   fail, and the PR body shows that run.

3. Every test uses the fixture. Change the import line in all
   `e2e/*.test.ts` files from `@playwright/test` to `./fixtures` for
   `test` and `expect`. Type-only imports (`Page`, `Locator`,
   `BrowserContextOptions`, …) may stay on `@playwright/test`. Helper
   files that aren't tests (`session.ts`, `accounts.ts`, `axe.ts`,
   `admin.ts`, `client-cleanup.ts`) use only `expect` and types, and stay
   as they are → verify:
   `grep -ln 'test.*from "@playwright/test"' e2e/*.test.ts` prints nothing
   for a value import of `test`, and `bash scripts/e2e.sh` (full run) is
   green.

4. The lint rule. A block in `eslint.config.mjs` for `e2e/**/*.test.ts`:
   `no-restricted-imports` forbids importing `test` from
   `@playwright/test`, with the message "Import test from ./fixtures: it
   keeps the e2e run silent (plan 52)." → verify: `pnpm lint` is 0; a
   scratch test file importing `test` from `@playwright/test` makes
   `pnpm lint` fail with that message (show the output in the PR body,
   then delete the file).

5. The Chromium flag. Keep `--mute-audio` as a second net, and change its
   comment to say the fixture is what silences every project → verify:
   `grep -n "mute-audio" -B2 playwright.config.ts`.

6. A full run, listened to. `bash scripts/e2e.sh` on the whole suite, with
   the machine's sound on. The lead says in the PR body that it heard
   nothing during the WebKit project, along with the run's pass count.

## Done when

- `bash scripts/e2e.sh` is green on both phone projects and
  `e2e/quiet.test.ts` is part of it.
- No `e2e/*.test.ts` imports `test` from `@playwright/test`, and lint
  enforces it.
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns", and no file under `src/`.
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`) and the review has no blocking findings.

## Commits

1. `test(test): a fixture that silences clips, plucks and speech`
2. `test(test): every e2e test runs on the quiet fixture`
3. `chore(harness): e2e tests import test from the quiet fixture`

PR title: `test(test): e2e runs make no sound in any browser`.
