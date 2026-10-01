# Blocked

Questions a run could not decide, and Bjarne's answers. Newest at the
bottom. One place only: during a run, `/escalate` and Bjarne's decision
sessions edit the main checkout's copy, and it is committed once, by a
`pr/docs-*` PR at the end of the run (a lefthook job refuses it on any
other branch). A decided State line is a spec: the lead of the named plan
reads it and follows it. Format:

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
State: decided: a, as built; 15 keeps the className. (Bjarne, 2026-09-30)

## 04 ui-kit · 2026-09-30 04:10
Question: `--ink-3` (hints, placeholders, labels, footer links) is below WCAG AA 4.5:1 for normal text: light #7C8599 is 3.41 on `--paper`, 3.17 on `--paper-2`; dark #737E95 is 4.26 and 3.80. Axe flags every `--ink-3` text on `/dev/kit` (first: the word-tile hint "Tap the words in order").
Options: a) keep the spec values and accept the axe findings; b) darken/lighten `--ink-3` to the nearest same-hue value that passes on both paper and paper-2: light #616C83 (4.87 / 4.52), dark #818BA0 (5.06 / 4.52); c) use `--ink-2` for text and keep `--ink-3` for non-text only.
Recommendation: b. One token change, the look barely moves, and every screen passes AA.
State: decided: b, light #616C83, dark #818BA0 (checked: 4.86/4.51 and 5.08/4.53), in the UI follow-up PR (after 11b merges: D1 ink-3, D2 Estonian size, D7 kit props, American UI text). (Bjarne, 2026-09-30)

## 04 ui-kit · 2026-09-30 05:00
Question: The living penguin is a button when tappable and needs an accessible name. The mockups have none (the penguin is unnamed, see spec "Still open").
Options: a) "Penguin"; b) something that says what a tap does, e.g. "Penguin, tap for a word"; c) wait for the beta group's name.
Recommendation: a for now; switch to the name once the beta group picks one. It's one default prop in `src/components/kit/live-penguin.tsx` (callers can pass `title`).
State: decided: a, "Penguin" until the beta group names it. (Bjarne, 2026-09-30)

## 04 ui-kit · 2026-09-30 05:40
Question: "Done when" asks `/dev/kit` to show every component in the spec's Components table (26), but the steps list only the shared primitives, and most of the rest are screen parts that plans 08, 11, 12, 13 and 15 build (top bar, answer box, feedback sheet, code input, chips, stats row, footer links…).
Options: a) 04 builds all 26 in `src/components/kit` (takes steps from 08/11/12/13/15); b) 04 builds the steps' primitives plus the small shared ones nobody owns (Wordmark, Streak badge, Key badge); the kit page lists the rest with the plan that builds them.
Recommendation: b. No plan's work moves, and each screen plan still composes from the kit.
State: decided: b, as built. (Bjarne, 2026-09-30)

## 04 ui-kit · 2026-09-30 06:40
Question: Spec and round 5 differ on three small sizes: the key badge (`.key`) uses 11 px text and a 6 px radius, and the audio button's "slow" label (`.round`) uses 11 px text. The spec's smallest type step is 0.75rem (12 px) and smallest radius `--r-sm` 12 px.
Options: a) keep the mockup's 11 px / 6 px (HTML wins) and add them to the spec; b) round to the spec scale (12 px text, 12 px radius).
Recommendation: a; they're tiny labels on key caps where 12 px looks heavy. The spec gets a line for them.
State: decided: a, keep 11 px / 6 px from the HTML; the spec gets a line for them. (Bjarne, 2026-09-30)

## 04 ui-kit · 2026-09-30 06:40
Question: The kannel's pure note logic is in `src/client/kannel-notes.ts`, next to `src/client/sound.ts` (the only `src/client` path 04 owns), to keep both under the 300-line limit and testable without Web Audio.
Options: a) keep the sibling file; b) fold it back into `sound.ts`.
Recommendation: a. No other plan owns it; plan 14 imports from `sound.ts`.
State: decided: a, as built. (Bjarne, 2026-09-30)

## 04 ui-kit · 2026-09-30 06:40
Question: `/dev/kit` 404s only when the Worker runs with `DEPLOY_ENV=production`. `src/server/env.ts` defaults it to "local", and nothing sets it for the deployed Worker yet (`wrangler.jsonc` has no such var). Without it, the (static, noindex, data-free) kit page would be public.
Options: a) plan 19 sets `DEPLOY_ENV=production` in the Worker's vars and curls `/dev/kit` for a 404 as part of its deploy check; b) also exclude `src/app/dev/**` from production builds.
Recommendation: a (plan 19 already needs the var for env validation to require the production secrets).
State: decided: a, plan 19 sets DEPLOY_ENV=production in the Worker vars and its deploy check curls /dev/kit and /dev/screens for a 404. (Bjarne, 2026-09-30)

## C4 unit-01-ellipsis · 2026-09-30
Question: The unit 1 dialogue has Liis repeat slowly as "Kuidas … läheb?" / "How's … it going?". Is an ellipsis inside a line natural enough as text, and acceptable for the TTS clip?
Options: keep it; write the line plainly ("Kuidas läheb?") and put "slowly" in the English; drop the line.
Recommendation: write it plainly; the ellipsis reads oddly and TTS may pause strangely.
State: decided: write it plainly, "Kuidas läheb?", with "(slowly)" in the English line; built in the naturalness PR (see C7 naturalness-calls). (Bjarne, 2026-09-30)

## C4 unit-04-dialogue-jump · 2026-09-30
Question: In the unit 4 dialogue Katrin says "Ma lähen nüüd välja" and "Tšau!", then two lines later she is back in the flat introducing Maria, with no line marking the time jump. Is that acceptable, or does it read as a contradiction?
Options: a) split into two short scenes; b) cut the goodbye and have Maria arrive while Katrin is still there; c) keep it.
Recommendation: b, the smallest change; it needs a naturalness check by a native reader.
State: decided: b, cut Katrin's goodbye so Maria arrives while she is there; Lucas says "Tule sisse" to Maria (sa form), not "Tulge"; built in the naturalness PR. (Bjarne, 2026-09-30)

## 15 legal-pwa · 2026-09-30 05:10
Question: The privacy policy and Impressum text are drafts written from `docs/legal.md`; no mockup has legal copy. Does the wording hold?
Options: a) Bjarne reviews both pages before Friday; b) ship as is.
Recommendation: a. `/privacy` has one section per item of the Legal checklist (ids listed in the PR body); `/impressum` shows `{{OPERATOR_NAME}}` etc. until the env values are set.
State: decided: a, reviewed section by section in the legal review session; text changes handed to the orchestrator as pr/legal-review (scope `legal`). New or changed rows: P9, A2, A4, A6 (under review), L4, L8–L11. Impressum values given, set as env at hosting (plan 19), never committed. Only open part: the email provider, which the recipients and retention text depend on (entry below). (Bjarne, 2026-09-30)

## 15 legal-pwa · 2026-09-30 05:10
Question: Step 4 says noindex "while `signup_mode` is `invite`", but reading `app_settings` from the root layout doesn't work in the Worker yet. First OpenNext can't bundle `pg` ("Could not resolve pg-cloudflare", fixable with `serverExternalPackages` in `next.config.ts`). Then every second request hangs and is cancelled ("the Worker's code had hung"), because `src/server/db/client.ts` keeps one `pg` Pool across requests. Plan 19 swaps the driver. Plan 07's `src/server/access.ts` (reads `signup_mode`) isn't merged either.
Options: a) noindex unconditionally for now (static `robots.ts` disallow + `robots` metadata), and tie it to `signup_mode` once 07 and 19 are in; b) read the DB per request now, breaking every page in the preview until 19; c) wait for 19.
Recommendation: a. The app stays invite-only until after the beta, so the result is the same; pages stay static. Making it dynamic later: `robots.ts` and the root layout call 07's helper; keep the robots meta in `<head>` (render it in the layout, not via an async `generateMetadata`, which Next 16 streams into `<body>` for browsers and which also pushes the manifest link out of `<head>`).
State: decided: a for the beta. On plan 19's pre-launch checklist: switching signup_mode to public must also make robots.ts and the robots meta follow it (the follow-up above), or the site stays noindex. (Bjarne, 2026-09-30)

## 15 legal-pwa · 2026-09-30 05:10
Question: The plan asks for icons and the preview image "exported with a script" but no script path is owned. 15 added `scripts/export-brand-images.ts` (Playwright's Chromium, already a devDependency) and a `brand:export` script in `package.json` so knip sees it as an entry. No dependency added.
Options: a) keep it there; b) move it.
Recommendation: a.
State: decided: a, keep scripts/export-brand-images.ts. (Bjarne, 2026-09-30)

## 13 home-progress-screens · 2026-09-30 10:00
Question: The plan says first visit has "one Start button, disclaimer line", but round 5 screen 1 has Start plus a quiet "I already have progress" and no disclaimer. product.md wants a disclaimer on the first screen, with no fixed wording.
Options: a) follow the HTML (Start + quiet "I already have progress") and add the disclaimer using the settings credit's existing words "Phrases are written with AI help and checked automatically, not by a native speaker."; b) drop the quiet button; c) wait for new copy.
Recommendation: a. The HTML wins (UX5), Start stays the only main action, and the disclaimer reuses agreed copy.
State: decided: a, as built. (Bjarne, 2026-09-30)

## 13 home-progress-screens · 2026-09-30 10:00
Question: Home's sub line has one mockup wording, "Welcome back. 12 reviews and a new lesson are ready." There is no copy for no new lesson, one review, or nothing due.
Options: a) derive grammatical variants from the same sentence ("12 reviews are ready.", "1 review and a new lesson are ready.", "A new lesson is ready.", plain "Welcome back." when nothing is due); b) wait for copy.
Recommendation: a. Same words, only number and the missing half change.
State: decided: a, as built. (Bjarne, 2026-09-30)

## 13 home-progress-screens · 2026-09-30 10:20
Question: Home's word of the day in round 5 has one round speaker button. The kit's `AudioButton` (04, `src/components/kit/`, not owned by 13) always renders the play and "slow" pair.
Options: a) use the kit pair as is; b) 04's owner adds a `slow={false}` prop so home can show the single button; c) 13 draws its own single button.
Recommendation: b, as a small follow-up to the kit; until then a.
State: decided: b, `slow={false}` on AudioButton in the UI follow-up PR (after 11b merges: D1 ink-3, D2 Estonian size, D7 kit props, American UI text); home switches to it there. (Bjarne, 2026-09-30)

## 13 home-progress-screens · 2026-09-30 10:40
Question: The summary's streak line "Today's petal. 3 more for a full week." has no wording for the seventh petal (week complete).
Options: a) "Today's petal." alone; b) new copy for a full week, e.g. a line about the full flower.
Recommendation: b is nicer but is a copy decision; a until Bjarne writes it.
State: decided: b, the full-week line is "Täis nädal! A whole week, a whole flower."; built in the UI follow-up PR. (Bjarne, 2026-09-30)

## 13 home-progress-screens · 2026-09-30 11:00
Question: Round 5 shows an active unit as "Unit 4, 60% steady" and on day one as "Unit 1, just started" (5%). Where does one switch to the other?
Options: a) under 10% steady reads "just started"; b) only at 0%; c) another threshold.
Recommendation: a. It matches both mockup rows. One constant in `src/components/progress/progress-copy.ts`.
State: decided: a, under 10% steady. (Bjarne, 2026-09-30)

## 13 home-progress-screens · 2026-09-30 11:20
Question: The iPhone install sheet needs a controlled `open` (the app decides when to show it), but the kit's `Sheet` (`src/components/ui/sheet.tsx`, 04) opens only from its own trigger.
Options: a) 13 builds `install-sheet.tsx` on `@base-ui/react/dialog` (already a dependency) with the Sheet's classes copied; b) 04's owner adds `open`/`onOpenChange` to `Sheet` and 13 switches to it.
Recommendation: b as a follow-up; one file changes in 13.
State: decided: b, controlled open/onOpenChange on Sheet and install-sheet switches to it, in the UI follow-up PR (after 11b merges: D1 ink-3, D2 Estonian size, D7 kit props, American UI text). (Bjarne, 2026-09-30)

## 02 content-build · 2026-09-30 04:03
Question: 02 content-build: pre-commit eslint job fails on any commit that stages src/generated/content.ts (eslint-ignored file passed by name → "File ignored" warning → --max-warnings=0 fails). Step 5 is verified but can't be committed. How should generated files pass the lefthook eslint job?
Options: A: add `--no-warn-ignored` to the eslint job in lefthook.yml (one flag, ignore list in eslint.config.mjs stays the only source of truth; changing a gate, so it needs your OK; the plan lead's attempt was blocked as a gate change); B: add `exclude: ["src/generated/**"]` to that lefthook job (same effect, second copy of the ignore list); C: gitignore src/generated and run content:build before next build in CI (CI then needs ffmpeg and network whenever a clip is missing).
Recommendation: A, it's one flag, fixes it for every future generated file, and keeps eslint.config.mjs as the only ignore list.
State: resolved by #18 (option A, `--no-warn-ignored` on the lefthook eslint job); src/generated/content.ts committed in #19.

## 01 srs · 2026-09-30 04:11
Question: Plan 01's "Done when" wants "nothing outside srs.ts imports ts-fsrs" enforced by lint, but eslint.config.mjs allows every external module everywhere (boundaries policy `origin: external`); a probe file in src/domain importing ts-fsrs lints clean. The config belongs to 00/harness, not 01.
Options: A: add a `no-restricted-imports` rule for `ts-fsrs` on `src/**` with an override allowing `src/domain/srs.ts` (5 lines, harness PR); B: leave it to review and grep; C: let 01 edit eslint.config.mjs.
Recommendation: A, a small harness PR, since .claude/rules/domain.md already claims the rule exists.
State: resolved by #21 (option A, no-restricted-imports for ts-fsrs outside src/domain/srs.ts)

## 03 auth · 2026-09-30 04:15
Question: PR #17 still has 1 blocking review finding after 2 fix rounds (D9 limit). Security lens, round 3: `/email-otp/send-verification-otp` with `type: "email-verification"` answers fast for unknown emails and slow (awaits the Brevo send) for existing users, so response timing reveals which emails have a Veidi account. Rounds 1–2 fixed the reset-path mail bomb, plain-text OTP storage, the Kelvin-sign per-email bypass and the forget-password status oracle.
Options: A: allow only `type: "sign-in"` in the before hook and in `sendVerificationOTP` (sign-in mails new and existing addresses alike, so no timing gap; nothing in plan 03 uses email-verification, since sign-in by code already sets emailVerified), then one more review; B: keep email-verification and make it constant-time (mail in the background for both cases); C: accept the timing leak for the beta.
Recommendation: A. It's a small change in src/server/auth/index.ts plus swapping the closed-paths test, and no plan needs verification codes. Allow a third fix round for #17: worktree ../veidi-wt/03-auth, lead session resumable with `claude --resume 2436eb8a-3ab3-4a53-b379-de107db93099`.
State: decided: A, plus a third fix round for #17 (explicit exception to E9's 2-round cap), then /review-pr. The round does: (1) allow only `type: "sign-in"` in the before hook and in `sendVerificationOTP`, swap the closed-paths test so email-verification gets the same 400 as forget-password; (2) forward Better Auth's refreshed session cookie from `requireSession` so the 90-day rolling session (A5) also rolls in the browser; (3) rename the "case and spacing" test to case only (drop or test the `.trim()`), and add a `customRules` limit for `/sign-in/anonymous` (about 10 per hour per IP); (4) code email becomes draft B: subject "Your Veidi code: 123456"; body "Someone asked to sign in to Veidi (veidi.app) with this email address." / "Your code is 123456" / "It is valid for 10 minutes." / "If this wasn't you, you can ignore this email. Nothing happens unless the code is entered." / footer "Veidi · <CONTACT_EMAIL>" (the Impressum's address; footer line left out when unset). No links, no other content. Email verification is legally covered by the sign-in code (research 2026-09-30: no German duty for a free no-marketing account; the account exists only after the inbox owner types the code). Shorter admin sessions go to plan 16 later, not this round. (Bjarne, 2026-09-30)

## 01 srs · 2026-09-30 04:40
Question: Review of #20 blocks on the fixture path: plan 01 owns `src/domain/__fixtures__/`, but `unicorn/filename-case` in eslint.config.mjs rejects that folder for the linted `old-fsrs.mjs` (an inline disable can't silence the directory check), so #20 uses `src/domain/fixtures/`. #20 also adds `src/domain/srs.parity.test.ts` (srs.test.ts hit max-lines 300), which isn't in 01's Owns.
Options: A: harness adds `src/**/__fixtures__/**` to eslint `globalIgnores` (1 line; plan 11 will hit the same rule with `src/components/exercise/__fixtures__/`), then 01 moves back with a `git mv` and Owns gains `srs.parity.test.ts`; B: amend 01's Owns to `src/domain/fixtures/` + `srs.parity.test.ts` and keep #20 as is (two fixture folder names in src/domain, since 05 uses `__fixtures__`); C: 01 edits eslint.config.mjs itself.
Recommendation: A, the fixture folder name is used by three plans and the lint rule should allow it once.
State: resolved by #22 (option A, `__fixtures__` allowed in unicorn/filename-case); #20 moves the fixtures back

## 01 srs · 2026-09-30 04:40
Question: `dayKey` (and so `review`/`retrievability`) reads the runtime's local time zone, as the old app did. Replaying one log on devices in different zones (travel, a laptop set to Berlin) gives different elapsed days for answers near 4 am, so S, D and due times differ per device, against "each client replays and gets the same result". The frozen contracts have no zone field.
Options: A: store the user's IANA zone in settings and pass it to dayKey (contract change in `src/contracts`); B: store the UTC offset on each answer event (contract change, exact replay); C: accept it as the old app did and document it.
Recommendation: B for exact replay, or C for the beta if a contract change is too much now; your call, it's architecture.
State: decided: B, now, before 05 starts. Every event (not only answers, since streak and daily time use `time` events) gets a required top-level UTC offset in minutes at the moment it happened (e.g. 180 for EEST); no fallback needed, there is no real data yet. `dayKey`/`daysBetween` and the srs functions take the offset instead of reading the runtime zone. Landed by the orchestrator as one small contract PR after #20 merges (exception to the frozen contracts, B2), through /review-pr and merge-when-green; 05 starts after it. "Today" for the planner and home screen still uses the device's current zone. (Bjarne, 2026-09-30)

## 01 srs · 2026-09-30 04:42
Question: PR #20 still has 1 blocking review finding after 2 fix rounds (D9 limit). Tests lens, round 3: plan step 5 wants the wrapper run with fuzz off and S, D and interval to match the old scheduler within 1e-6. The wrapper hard-codes `enable_fuzz: true` (seeded by event id), so the parity test never runs it unfuzzed. Three day-interval mismatches are labelled FUZZ with nothing proving fuzz caused them; a real interval-rule change (e.g. 7 → 6 days) could hide inside the fuzz window. Rounds 1–2 fixed the fixture paths and pinned the sub-2.5-day rows.
Options: A: give the internal ts-fsrs setup a fuzz flag (on in `review`, off in a test-only path inside srs.ts, frozen interface unchanged) and assert unfuzzed parity to 1e-6 on every row; B: pin the fuzz-off interval per mismatching row by computing it in the test from the old scheduler plus ts-fsrs's documented rules; C: accept the current fuzz-window test for the beta.
Recommendation: A, if a non-exported fuzz flag counts as keeping the frozen interface; allow a third fix round for #20 (worktree ../veidi-wt/01-srs, lead session resumable with `claude --resume 12660cdf-ca2c-4bc4-a10c-dde7eb449367`).
State: decided: C, accept the current fuzz-window test for the beta, no third fix round. The blocking finding is overridden: old progress is not imported (architecture.md), 105 of 121 replayed answers match to the ms, 13 differ only by ts-fsrs's documented learning-step rules (Hard 6 min vs 5.5 or 10), 3 are the fuzz rows (figure corrected after merge; the decision is unchanged), and the worst case is a 5–6 instead of 7 day interval. Lead rebases #20 onto main and adds the review notes' PR-body items (fuzz deviation from step 5 and the 2-day gap on u01-5-06, `pnpm test:cov` numbers for srs.ts and days.ts, the DST due-a-day-early edge case as a known difference). No code changes. Then the orchestrator removes `review:blocking` with a PR comment citing this entry and merges with merge-when-green. A fuzz-off parity test is an optional post-beta follow-up. (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 05:58
Question: Step 7 asks for a shadowing step (`Lesson.shadow`, product.md "Session end: shadowing"), but round 5, round 6 and the spec have no screen, layout or copy for it.
Options: A: design it (label, how lines play, whether the learner records or just repeats, the button that ends it) and 11 or 14 builds it later, about one component plus a test; B: drop shadowing from the beta; C: a plain phrase list reusing the lesson intro's PhraseRow with a "Done" button, with the copy still needing sign-off.
Recommendation: C for Friday, since it reuses finished parts, once someone signs off on a label and a button word.
State: decided: port the old app's shadowing (learn-estonian/app/main.mjs doShadow) into the Veidi look, built in a new PR 11b (see the 11 exercise-screens · 06:21 entry). Up to 2 `Lesson.shadow` lines from today's lessons (fallback: one seen item), one card each: label "Shadowing · speak along with the audio, three times", the Estonian line, note "Copy the melody and the long sounds, not only the words. Start slow, then normal speed.", the kit's audio pair (autoplays slow), button "Done". No recording. (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 05:58
Question: Step 6 asks for dialogue comprehension questions, a score and audio per line, but round 5's dialogue has only the lines, "Play all", "Hide English" and "Done". `Dialogue.questions` exists in the contract.
Options: A: design the question UI (option buttons, right and wrong states, score copy such as "2 of 3") and 11 adds it; B: questions are not shown in the beta; C: reuse the sound-drill option cards and sheet, with only the score copy needing sign-off.
Recommendation: C, since the parts exist and only the score line is new copy.
State: decided: port the old app's listening flow (main.mjs doDialogue) into the Veidi look, built in PR 11b. Listen screen: "Listen to the whole conversation. Don't read along: the text comes after the questions.", "Play conversation" (autoplays), "To the questions". Then per question: "Question N of M", the question, options as the sound drill's option cards (right in cornflower, wrong marked), "Hear it again", "Next" enabled after a pick. Then the round-5 dialogue screen as the transcript with per-line audio and the score line "N of M right", button "Continue". Records the `dialogue` event with score/of. (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 05:58
Question: The spec and plan 11's "Done when" say the Estonian text is the largest thing on every exercise screen, but round 5 (which wins over the spec) sizes the English prompt above it. At 375 px the word tiles are 20 against a 24 prompt; typing, cloze and dictation are 24 against 24; the lesson intro phrases are 20 against a 32 English title; the dialogue is 20 against a 32 title. Only the sound drill (32) meets the rule.
Options: A: keep the mockup sizes and drop or relax the rule; B: follow the rule, with tiles and the typed answer at `--t-2xl` (32) and prompts staying at 24, a change of a few classes in `src/components/exercise`; C: shrink English prompts to `--t-lg`.
Recommendation: B for the exercise cards, which is what the rule is for; keep the lesson intro and dialogue titles as in the mockup.
State: decided: B, tiles and the typed answer at --t-2xl on the exercise cards, intro and dialogue titles as mocked, in the UI follow-up PR (after 11b merges: D1 ink-3, D2 Estonian size, D7 kit props, American UI text). (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 05:58
Question: The sound drill's feedback line explains the sound ("õ sits between o and u, …" when right, "For õ the lips stay spread, …" when wrong), but `SoundPair` in the frozen contract has no field for it. `Lesson.sound.note` is HTML for the intro.
Options: A: add right and wrong notes per sound tag to content (a contract change); B: a small map from sound tag to notes kept in the UI or content build outside the contracts; C: no note line in the beta.
Recommendation: B for the beta, so there's no contract change, with the content lane writing the lines.
State: decided: B: a small data file outside src/contracts maps each sound tag (s:length, s:o-tilde, s:umlaut, s:r-sound, s:stops) to a right and a wrong note (American English), written by a content PR (pr/content-sound-notes, coder opus, seeded with the mockup's õ lines); plan 14 reads it and passes `notes` to SoundDrillCard. (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 05:58
Question: Step 1's "recall step" in the lesson intro has no mockup or copy. The intro in round 5 ends with "Practise these".
Options: A: "Practise these" is the recall step (the lesson's items come back as cards via the planner); B: an in-intro recall (for example English hidden until tapped), which needs design and copy.
Recommendation: A. It matches the mockup and the planner already schedules the lesson's items.
State: decided: A, "Practise these" is the recall step (text becomes "Practice these", P14). (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 05:58
Question: The leave sheet says "You're N minutes in." There is no singular copy for 1 minute.
Options: A: "You're 1 minute in."; B: never show the sheet before 2 minutes.
Recommendation: A, as plain English.
State: decided: A, "You're 1 minute in." for 1; built in the UI follow-up PR. (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 07:10
Question: Two review notes on #30 need paths that plan 11 doesn't own. (1) Nothing makes the exercise layout follow the on-screen keyboard. `src/app/layout.tsx` has no `viewport.interactiveWidget` and nothing reads `visualViewport`, so in iPhone Safari the keyboard may cover the letter bar and Check. (2) Round 5 turns the word-tile sentence box cornflower on right and red with a nudge on wrong, but the kit's `TileTray` (plan 04) has no `state` prop.
Options: A: plan 14 sets `interactiveWidget: "resizes-content"` in layout.tsx plus a `visualViewport` offset in the session shell, checked on a real iPhone, and a small follow-up adds `state` to `TileTray`; B: accept both for the beta.
Recommendation: A for the keyboard (it decides whether typing works on a phone). For the tile box, A if there's time, otherwise B.
State: decided: A: plan 14 sets interactiveWidget resizes-content plus a visualViewport offset, checked on a real iPhone; TileTray `state` in the UI follow-up PR (after 11b merges: D1 ink-3, D2 Estonian size, D7 kit props, American UI text) if time allows before Friday, else after. (Bjarne, 2026-09-30)

## C5 units-05-08 · 2026-09-30 06:55
Question: Unit 7 asks for a free table as "Kas täna on vaba laud?" (item c07-3-07 and the u07-dialogue opening line). It is grammatical, but the usual phrasing is "Kas teil on täna vaba laud?", which needs the adessive from unit 9. Is the unit 7 wording natural enough to ship?
Options: a) keep it as is (no cost, may sound slightly off to natives); b) use "Kas mõni laud on täna vaba?" (adds mõni, not yet taught); c) keep "Kas teil on täna vaba laud?" as a fixed chunk explained in a hint, ahead of unit 9 (small sequencing exception).
Recommendation: c. It's what a learner will actually hear and say on the phone, and chunks before their grammar already happen in units 1–4.
State: decided: c, "Kas teil on täna vaba laud?" as a fixed chunk with a hint, item c07-3-07 and the dialogue opening line; built in the naturalness PR. (Bjarne, 2026-09-30)

## 11 exercise-screens · 2026-09-30 06:21
Question: PR #30 still has 5 blocking review findings after 2 fix rounds (D9 limit). 4 are the design gaps lead11 already escalated above ("Step 6" dialogue comprehension questions, score and per-line audio; "Step 7" shadowing step): round 5/6 and docs/ have no mockup or copy for either, and all three lenses block on them every round. 1 is new (design): on the lesson intro at lg the "Practise these" button sits bottom left because `lg:justify-self-end` has no effect in a flex column (src/components/exercise/lesson-intro.tsx:65). Rounds 1–2 fixed the play-all double advance, Enter on tiles, focus after Check, the feedback bar layout, the flex-1 wrapper and the md breakpoint.
Options: A: decide the questions/score and shadowing UI (answer the two Step 6 / Step 7 entries above), then allow a third fix round that builds them plus the one-line alignment fix; B: cut questions/score and shadowing from plan 11 (move them to a later plan) so #30 merges after the alignment fix; C: merge #30 as is with those parts deferred.
Recommendation: B for tonight's graph (14 is blocked on 11), then A as its own plan once the design exists. Worktree ../veidi-wt/11-exercise-screens, lead session resumable with `claude --resume 75c9d105-1d01-4bd4-ba73-cdb0c46bd9fa`.
State: decided: split. #30 gets a third fix round (explicit exception to E9) for the lesson-intro "Practise these" alignment only, then /review-pr; findings about the missing questions/score and shadowing are out of scope for #30 (they move to 11b) and are not blocking. Then a new PR 11b (branch pr/11b-dialogue-shadowing, new files in src/components/exercise/ plus their tests, coder sonnet) builds the listening quiz and shadowing exactly as decided in the Step 6 and Step 7 entries above, with its own review rounds. Plan 14 wires both. (Bjarne, 2026-09-30)

## C6 unit-09-naturalness · 2026-09-30 07:40
Question: Are these unit 9 lines natural enough? "Ütle talle tervist!" is taught as a set phrase and "talle külla" appears only in the dialogue, both slightly beyond the grammar note; "Kas sa tuled täna peole?" and "Väga tore!" read a little plain.
Options: keep as written; rephrase the flagged lines in a fix PR after C7.
Recommendation: keep; all are correct Estonian, and C7's back-translation will show if any confuses.
State: decided: keep as written, except what C7 naturalness-calls changes. (Bjarne, 2026-09-30)

## C6 unit-10-naturalness · 2026-09-30 07:40
Question: Unit 10 lines a native speaker should check: "Jah, ma joon." (reply to "Joo palju teed!"; "Jah, joon küll" is more natural but küll comes later), "Mida sulle meeldib teha?" (vs spoken "Mis sulle meeldib teha?"), "Mul on nälg." (vs colloquial "Mul on kõht tühi"), and the kurk/kurg sound pair, whose final-stop difference is subtle.
Options: keep as written; switch to the more colloquial forms; replace the kurk/kurg pair.
Recommendation: keep; each is correct and fits the pattern the unit teaches.
State: decided: keep as written, except what C7 naturalness-calls changes. (Bjarne, 2026-09-30)

## C6 unit-11-naturalness · 2026-09-30 07:40
Question: Unit 11 word order and phrasing: "Mitmendal mail kontsert on?" (vs "... on kontsert?") and "Mis kuupäev laupäeval on?" in the dialogue.
Options: keep as written; move "on" before the subject.
Recommendation: keep; both orders are used.
State: decided: keep as written, except what C7 naturalness-calls changes. (Bjarne, 2026-09-30)

## C6 unit-12-naturalness · 2026-09-30 07:40
Question: Unit 12 lines to confirm: "Me nägime metsas põtra." (partitive with nägema), "Kuidas sa sinna sõitsid?" (chosen over the more idiomatic "Kuidas sa sinna said?" to practise sõitma), "Kas sa jääd siia?" (meaning leans on context).
Options: keep as written; switch to "said"; add context to the "jääd" line.
Recommendation: keep; all are correct, and the choices serve the lesson.
State: decided: keep as written, except what C7 naturalness-calls changes. (Bjarne, 2026-09-30)

## C7 naturalness-calls · 2026-09-30 08:05
Question: C7 found 14 distinct "grammatical but maybe odd" lines it must not decide (19 `judgement` rows in `content/pipeline/validation.md`, PR #33, because some lines show under two checks; "to go" is in C7 english-variety): u09 dialogue, Kadri and Daniel reappear with a different backstory than in unit 03 (should recurring names keep theirs? also a blocking finding); u01-2-03 note "no separate word for it"; u02 dialogue "Me oleme valmis." as a class opener; kali glossed "kvass"; u04 dialogue scene jump and "Tulge sisse. Palun istuge." to one peer; u05-3 sound "English r can sound like l"; u05 dialogue seller calling stock "vana"; c07-3-07 "Kas täna on vaba laud?" vs "Kas teil on täna vaba laud?"; u10-3 "Estonians rarely say plus or minus"; c11-3-08 "Mitmendal mail kontsert on?"; u11 dialogue "reedel õhtul" vs u12 "reede õhtul"; u11 dialogue "Then the cinema is my present!"; u12 dialogue "My sister has her birthday on Saturday."
Options: A: a native speaker goes through the list once and marks keep/change (an hour); B: keep all as written (no cost now, risk of odd lines shipping); C: fix PRs rewrite them on the reviewers' suggestions (fast, but that is the rewrite-on-a-hunch the plan forbids).
Recommendation: A, and the fix PRs for blocking findings pick up whatever is marked "change".
State: decided: no native-speaker review (P7). One content PR (pr/fix-naturalness) changes exactly these: u01 dialogue ellipsis line plain; u04 dialogue scene jump (C4 entry); c07-3-07 and u07 dialogue to "Kas teil on täna vaba laud?" as a chunk; "reede õhtul" in both u11 and u12; u11 English "Then the movie's on me!"; u12 English "It's my sister's birthday on Saturday."; u05-3 sound note "can sound like l" softened to "can sound unclear". Everything else in this list is kept as written (Kadri/Daniel is handled in C7 blocking-fixes). (Bjarne, 2026-09-30)

## C7 english-variety · 2026-09-30 08:05
Question: The course writes British English (flat, mum, colour, bill) but unit 06 has American "For here or to go?", and c11-3-16 gives "teisel korrusel" as "second floor", which is one floor too high in British English. Which variety is the target?
Options: A: British throughout (change "to go" to "take away" and the floor to "first floor" or add a note on Estonian floor numbers); B: American throughout (change flat/mum/colour…, many items); C: allow both, add a floor-numbering note.
Recommendation: A, it's two small fixes and matches almost everything already written.
State: decided: B, American English throughout, content and app text, and for all future content (decisions.md P14). "For here or to go?" stays. c11-3-16 keeps "second floor" (correct in American English) and gets a note that Estonians count the ground floor as the first. One content PR sweeps the 12 units (flat → apartment, mum → mom, colour → color, bill → check, centre → center, …; English side only, no Estonian changes) and one small UI PR sweeps screen text ("Practise these" → "Practice these", …). Mockup wording still wins (UX5) except for spelling and word choice. (Bjarne, 2026-09-30)

## C7 eslint-venv · 2026-09-30 08:05
Question: The Vabamorf venv the plan puts at `scripts/content/morph/.venv` holds .js files from pip packages, and `pnpm lint` then fails on 51 problems in it. The fix is one line in `eslint.config.mjs` (not owned by C7).
Options: A: add `"**/.venv/**"` to `globalIgnores` in `eslint.config.mjs`; B: move the venv outside the repo (changes the plan); C: delete the venv after each run (current workaround).
Recommendation: A, one line, whoever owns the lint config next.
State: resolved by #34 (option A, `**/.venv/**` in eslint globalIgnores)

## C7 coverage-open · 2026-09-30 09:10
Question: Two C7 checks are unfinished in PR #33. Coverage of the EKI A1 list was not run for any unit (the lists live only in the main checkout's gitignored `content/_internal/`; copying them into the C7 worktree was declined). The open-web verbatim search was not run for units 03, 06, 09, 12 and only partly for 08, 11 (search cap). `validation.md` marks both under "Open items".
Options: A: after merge, a fresh C7 session in the main checkout runs coverage (numbers only to `content/_internal/coverage.md`) and the verbatim web layer for those six units, then replaces the `open` lines; B: allow copying the lists into C7 worktrees and rerun in this PR; C: drop coverage from C7 (changes the plan).
Recommendation: A, it keeps the lists in one place and can run together with the C7 rerun after the fix PRs.
State: decided: A, extended. After the four C7 fix PRs merge, one fresh session in the main checkout (where `content/_internal/` is) runs: (1) coverage of the EKI A1 list, numbers and missing words only in the gitignored `content/_internal/coverage.md` (L7: no list content in git); (2) the verbatim open-web layer for units 03, 06, 08, 09, 11, 12 and the fixed units; (3) a new cast check: our recurring characters (names, origins, roles, relations) against the casts of Keeleklikk, Keeletee, "E nagu Eesti" and "Tere!"; a matching cast is a blocking finding. Results replace the `open` lines in `content/pipeline/validation.md` in one small PR; new blocking findings become fix PRs like the first five. Missing A1 words are recorded only; adding vocabulary is a later content decision for Bjarne. (Bjarne, 2026-09-30)

## C7 blocking-fixes · 2026-09-30 11:00
Question: How to fix the 5 blocking findings in `content/pipeline/validation.md` (PR #33)?
Options: one small `fix(content)` PR per unit (07, 08, 09, 11) with the fixes below; or rewrite more broadly.
Recommendation: the four small PRs.
State: decided: four PRs, one lead each, through review and merge-when-green, then C7's checks rerun on those units. (1) unit 07 sound pair and note: replace "vanna" with a real short/long n pair (e.g. lina / linna or kana / kanna), checked with Vabamorf. (2) unit 08 grammar u08-1: add one or two plain sentences on what a case is (Estonian has 14, learned one at a time) before "the genitive". (3) unit 08 u08-2: point to unit 2's "Ma olen pärit Austraaliast" instead of the removed unit 1 item. (4) unit 09 dialogue lines 9–10: keep Kadri and Daniel, make the backstory agree with unit 03 (Daniel's parents live in Nigeria, his sister in Tartu). (5) unit 11 c11-3-16: superseded by the English-variety decision (American): keep "second floor", add a note that Estonians count the ground floor as the first. (Bjarne, 2026-09-30)

## A15 last-review-offset · 2026-09-30 11:20
Question: PR #36 (A15): the frozen `SrsCard` has no field for the last review's UTC offset, so `review()` and `retrievability()` read the last review at the current answer's offset. After a review between 4 and 5 am followed by a DST switch or a trip, elapsed days can be one higher, once. Replay stays identical on every device.
Options: accept (pinned in srs.ts header and the test "reads the last review at the new answer's offset"); add `lastReviewOffsetMin` to `srsCardSchema` (another contract change while 05 builds on it).
Recommendation: accept.
State: decided: accept, no further contract change. (Bjarne, 2026-09-30)

## 15 legal-review email-provider · 2026-09-30 12:26
Question: Bjarne wants a designed code email (HTML, with the penguin). Brevo adds an open-tracking pixel to HTML transactional mail that can't be switched off (only anonymised), which clashes with "no tracking" (German DPAs treat email pixels as needing consent). Separately, hello@veidi.app needs a real mailbox so Bjarne can reply as that address from Outlook or Apple Mail.
Options: sending: a) Scaleway TEM (French, EU only, no tracking feature, 300/month free then €0.25 per 1,000); b) Lettermint (Dutch, EU, no tracking on free, €10/month above 300); c) Brevo with anonymous tracking, disclosed. Mailbox: a) mailbox.org Standard (German, €4/month, IMAP/SMTP); b) Migadu, Fastmail, Proton; c) Cloudflare Email Routing only (forward, can't send as hello@). Penguin embedded as an inline CID image, never loaded from a server.
Recommendation: Scaleway TEM from a subdomain (e.g. mail.veidi.app) plus mailbox.org Standard. No US company then touches users' email addresses or reports; A6 and `src/server/mail.ts` change, and the privacy recipients and retention text name both.
State: decided: sending stays Brevo (c), with a designed HTML code email incl. the penguin, anonymous tracking disclosed, retention 1 month, support asked to switch tracking off; mailbox a) mailbox.org Standard, domain stays at Cloudflare, one address hello@veidi.app. (Bjarne, 2026-09-30)

## 15 legal-review claims-ahead-of-code · 2026-09-30 13:10
Question: The new privacy text states some things that no code does yet, and that aren't covered by the merge gate (B1 #52, B3 legal-export, plan 12): (1) guest deletion after 30 days, account deletion after 12 months and the warning email two weeks before (L4: no cron job yet); (2) Cloudflare logs kept 3 days (L9: `observability` not yet set in `wrangler.jsonc`, plan 19); (3) "try Veidi for a day", then an account is needed (A4 gate, plan 14 step 2); (4) Brevo's anonymous open counting (A6 mail changes, separate PR). Everything else matches the code: 6-digit hashed code valid 10 minutes, rolling 90-day sessions, 7-day invite cookie, rate-limit rows pruned after the longest window (1 hour), `inviteCode` on the user.
Options: a) merge as planned: (1) is due before the first deletion (December at the earliest, per L4), (2) and (4) land before launch with plan 19 and the mail PR, (3) is only stricter than today; b) add plan 14 and the A6 mail PR to the merge gate.
Recommendation: a. Nothing stated is less protective than what the code does today, and each gap has an owner and a deadline before it matters.
State: decided: a (Bjarne, 2026-09-30); the L4 job is plan 25 (pr/25-retention). Moved here from #53 on 2026-10-01, since blocked.md is committed only by pr/docs-* PRs.

## 15 mail-brevo penguin-image · 2026-09-30 12:44
Question: The designed code email was to embed the penguin as an inline CID image. Brevo's transactional API can't do that: its `attachment` objects have only `url`, `content` and `name`, no content id, and Brevo staff confirmed on 2025-10-04 that "embedding images (CID header) is not supported for transactional emails either via API or SMTP" ([community thread](https://community.brevo.com/t/does-transactional-email-support-embedded-image/6665), [API reference](https://developers.brevo.com/reference/send-transac-email)). A base64 `data:` image isn't a way out either, because Gmail and Outlook drop it.
Options: a) hosted image on veidi.app (a static PNG such as `/email/penguin.png` in `<img src>`; the mail client fetches it from our server when the email is opened, which our logs and Cloudflare could see, and many clients block or proxy remote images by default); b) no image (the HTML is designed with the colors and type, just without the penguin).
Recommendation: b. It keeps "never loaded from a server" from the entry above and adds no second open signal next to Brevo's anonymous pixel. Adding a) later is one `<img>` plus one static file.
State: decided: b, no image, as built in #54. (Bjarne, 2026-09-30)

## 08 account-link-delete · 2026-09-30 11:25
Question: The guest-link hook has to be registered as `anonymous({ onLinkAccount })` in `src/server/auth/index.ts`, which 08 doesn't own (03, merged; 07 edits the `databaseHooks` in the same file).
Options: a) 08 changes only the `anonymous()` call and adds one import; b) leave the hook unregistered until someone who owns the file wires it.
Recommendation: a. Two lines, away from the `databaseHooks` block 07 touches.
State: decided: a, as built in #46. (Bjarne, 2026-09-30)

## 08 account-link-delete · 2026-09-30 11:41
Question: Copy the mockups and spec don't give for save progress and delete account. (1) Step 1 sub-line: the mockup says "Your first 6 phrases…", but /save has no phrase count until plan 14 wires replay. (2) Code errors: wrong, expired, too many tries, too many codes sent, no connection. (3) Where a successful save goes. (4) The delete confirm dialog (no mockup) and its error.
Options: a) 08 ships these strings, all in `src/components/save-progress/copy.ts`: (1) "Your progress is saved on this device only. Add your email and it follows you to any phone, tablet or computer." (count version kept for when a count is passed); (2) "That code doesn't match. Check the email and try again." / "This code has expired. Send a new code." / "Too many tries with this code. Send a new code." / "Too many codes sent. Try again in a few minutes." / "No connection. Check your internet and try again."; (3) home `/`; (4) title "Delete your account?", body "Your progress, settings and reports are removed right away. This can't be undone.", buttons "Delete my account" / "Cancel", error "Your account wasn't deleted. Check your connection and try again."; b) Bjarne writes the strings and 08 waits.
Recommendation: a. Follows the spec's copy rules (fact and fix, no apology), and each string is one line in one file.
State: decided: a, all strings as shipped in #46. (Bjarne, 2026-09-30)

## 08 account-link-delete · 2026-09-30 12:10
Question: Save progress needs a message for errors that are neither a code problem nor a lost connection (server 500, an address the server rejects). Showing "No connection…" there would be wrong.
Options: a) "That didn't work. Try again in a moment." in `src/components/save-progress/copy.ts`; b) Bjarne writes it.
Recommendation: a. Same rules as the other strings in the 11:41 entry; one line to change.
State: decided: a, as shipped in #46. (Bjarne, 2026-09-30)

## 07 invite-gate · 2026-09-30 11:58
Question: Rebasing #45 onto main (#44) turns 27 tests red in paths 07 doesn't own. `src/app/api/events/route.int.test.ts:16` and `src/app/api/settings/route.int.test.ts:15` create users with `ctx.internalAdapter.createUser(…)` outside a request and never set `signup_mode`. 07's hook reads a missing `signup_mode` as invite (the plan's closed beta by default) and refuses a create with no request context (fail closed). Who changes what so both hold?
Options: A: 06's two test files call `setSignupMode("public")` (from `src/server/auth/test-helpers.ts`) after `resetDatabase()`, 2 lines each, done by the orchestrator or 06 once #45 lands (then #45 rebases green); B: `resetDatabase()` in `src/test/db.ts` (plan 00) seeds `signup_mode = public` for every test and invite-mode tests set invite explicitly, one place, but it hides the closed-by-default behaviour from every other test; C: 07 lets a create with no request context through, no other plan touched, but weakens fail closed, which review kept through two rounds.
Recommendation: A. Smallest change, and the tests that create users say which mode they run in.
State: resolved by the orchestrator: A, inside #45 (setSignupMode exists only on 07's branch; plan 06 is merged, so its two test files have no other owner). Test-only, no product impact. (orchestrator, 2026-09-30)

## 12 reports · 2026-09-30 12:04
Question: lead12 (started 12:03 in ../veidi-wt/12-reports with `--model opus --permission-mode auto`, like every other lead) had every Bash call denied, including `git branch --show-current; ls .env.local`, so it stopped at setup. Leads 08, 09 and 10 run in the same mode at the same time with Bash allowed. Nothing was changed and no coder started.
Options: A: Bjarne checks the permission prompt or settings for that worktree and allows Bash, then the orchestrator resumes lead12 with /implement-plan 12; B: the orchestrator restarts lead12 once in a fresh session and escalates again if it repeats.
Recommendation: B only with Bjarne's OK, since retrying a denial could count as working around it; otherwise A.
State: resolved (Bjarne chose B): not a general Bash block. The only command lead12 tried was `git branch --show-current; ls .env.local`, and `ls .env.local` hits the `Read(./.env.local)` deny rule; a fresh session ran `git branch --show-current` fine. implement-plan step 1 ("`.env.local` exists") invites this; `test -f .env.local` or trusting dev-db.sh would avoid it (harness follow-up for Bjarne). 12 resumes in the next free slot. (orchestrator, 2026-09-30)

## 10 event-sync · 2026-09-30 13:10
Question: After review #47 the outbox is one IndexedDB database per user (`veidi-queue-<userId>`), so a shared browser never sends A's answers under B. When a guest links an account on /save (#46), onLinkAccount moves the guest's server rows, but answers still in the guest's local outbox stay in the guest's database and are never sent: the guest session is gone. What should happen to them?
Options: A: /save flushes the guest outbox (`createSync({ queue: queueFor(guestId) }).flush()`) before starting the link, and refuses to link while it fails (a few lines in 08's `src/components/save-progress`; sign-in needs a connection anyway); B: after sign-in, the client moves rows from the last guest's database (id kept in localStorage) into the account's database, which then sends them (more code, covers an offline link); C: accept losing them (rare: needs unsent answers at the moment of linking).
Recommendation: A. Smallest change, uses the existing flush, and linking already requires the network.
State: decided: A. /save flushes the guest outbox before linking and refuses to link while the flush fails. Small follow-up PR in `src/components/save-progress` (08 is merged, no other owner). (Bjarne, 2026-09-30)

## 10 event-sync · 2026-09-30 15:20
Question: Review #47 round 2 (security): `/api/events` files rows under the cookie's user, so a stale tab still showing user A can post A's outbox with B's cookie after A signs out and B signs in on the same browser. The client side (plan 10) now tags every POST with `X-Veidi-User: <userId>` and stops at the first 401 or 409. If the tab was offline or idle during the switch, though, its first POST after the switch still goes out under B and succeeds. Only the server can close that, in `src/app/api/events/route.ts`, which plan 06 owns and which is merged.
Options: A: the route returns 409 `conflict` when `X-Veidi-User` is present and differs from `user.id`, and 400 when it's missing (about five lines plus an int test; `conflict` is already in errorCodeSchema, so no contract change); B: A, but a missing header is allowed for a while (old tabs), to be tightened later; C: client only, accept the stale-tab gap.
Recommendation: A. It closes the cross-account write for good, and the only client is the one that already sends the header.
State: resolved by the orchestrator: the server check goes into #47 (plan 06 is merged, its route has no other owner). (orchestrator, 2026-09-30)

## 12 reports copy · 2026-09-30 15:55
Question: (from #57) The report sheet's chip labels follow `docs/architecture.md` (5), the round-5 mockup shows 4 with other wording. The error line "Couldn't send the report. Please try again." is placeholder.
Options: a) architecture's 5: Estonian is wrong · Translation is wrong · Audio sounds wrong · App bug · Other; b) mockup wording; c) new wording.
Recommendation: a.
State: decided: a, as built in #57. The error line was not raised separately; it stays as shipped. (Bjarne, 2026-09-30)

## fix-us leftovers · 2026-09-30 15:55
Question: (from #58) English leftovers after the American sweep: "British *bird*" as a sound reference (u06-1, u09-1, u09-2) plus "like *law* with rounder lips" (u09-1, cot/caught merger); US phrasing for dates, clock times, "That's lovely!", "these ones"; veto any word swaps (training→practice, toilet→restroom, flatmate→roommate, lovely→beautiful, ill→sick, temperature→fever, football→soccer, "Pity."→"Too bad.", "Mind"→"Watch").
State: decided: the sound notes describe the mouth position with no English reference word (small content fix PR over u06-1, u09-1, u09-2 notes, including the *law* line). Everything else stays: "the fifth of May", "half past two", "That's lovely!", "these ones", and every word swap in #58. (Bjarne, 2026-09-30)

## harness implement-plan env check · 2026-09-30 15:55
Question: (from 12 reports 12:04) implement-plan step 1 checks `.env.local` with `ls`, which hits the `Read(./.env.local)` deny rule.
State: decided: change the check to `test -f .env.local` in the implement-plan skill, small harness PR. (Bjarne, 2026-09-30)

## orchestrator L4 retention job · 2026-09-30 17:40
Question: The privacy text (#53) promises guest deletion after 30 days, account deletion after 12 months and a warning email two weeks before (L4). No plan builds that job.
Options: a new small retention PR now; inside plan 19; soften the text.
Recommendation: a new small PR now.
State: decided: new small PR (pr/retention): scheduled job deleting inactive guests (30 days) and accounts (12 months) with the warning mail two weeks before; lands before the beta. #53 merges as planned (its 'claims-ahead-of-code' entry: a). (Bjarne, 2026-09-30)

## 14 open-session meter · 2026-09-30 17:40
Question: The open-session meter fills after 20 answered cards (OPEN_SESSION_CARDS, stand-in; the spec gives no number).
State: decided: 20 cards, as built in #61. (Bjarne, 2026-09-30)

## 09 five-minute lessons · 2026-09-30 17:40
Question: A 5-minute session can't fit a new lesson (lesson 1 needs ~5.5 min to start), so 5-minute learners rarely get new material.
Options: start it anyway when nothing is due; keep as is; shorter lessons.
State: decided: keep as is. 5-minute learners mostly review; the first visit uses 10 minutes. (Bjarne, 2026-09-30)

## 09 sound drill placement · 2026-09-30 17:40
Question: The planner puts sound drills only into leftover time; product.md puts one inside the lesson; P4 says keep the old planner's adaptation.
State: decided: product.md wins here: a sound drill right after the lesson's sound note, plus leftover-time drills as now. Small planner PR (src/domain, plan 09 is merged). (Bjarne, 2026-09-30)

## 14 bud flight and end chord · 2026-09-30 17:40
Question: The bud flight into the summary's streak and the end chord were left out of #61 (FlowerMeter exposes no bud position).
State: decided: small follow-up PR before the beta: FlowerMeter exposes the bud's rect/ref, the summary wires the flight and the chord. (Bjarne, 2026-09-30)

## C7 rerun unit 12 verbatim · 2026-09-30 17:40
Question: u12 c12-2-09 "Ma ootasin sind pool tundi." / "I waited for you for half an hour." matches the 50languages phrasebook (lesson 24) word for word (#60).
State: decided: keep it as a stock phrase; downgrade the finding to minor in content/pipeline/validation.md. (Bjarne, 2026-09-30)

## C7 rerun verbatim gaps · 2026-09-30 17:40
Question: The open-web verbatim layer of the rerun (#60) is partial (search budget ran out; coder-opus has no web search).
State: decided: finish it before the beta: one fresh session per unit with web-capable (general-purpose Opus) agents, notes first, from the main checkout; new matches become fix PRs. (Bjarne, 2026-09-30)

## 14 workers db connection · 2026-09-30 17:40
Question: In the OpenNext Workers preview Start never gets you in; src/server/db/client.ts likely keeps one pg connection that Workers can't reuse across requests.
State: decided: fix now in a small PR: open the pg connection per request, no new dependency, so the preview and plan 18's e2e work. Plan 19 still picks the production driver (Neon driver or Hyperdrive). (Bjarne, 2026-09-30)

## 22 learning-pace · 2026-10-01 02:32
Question: Step 2 (sound drill right after the lesson's sound note, decided in "09 sound drill placement") is built and its domain tests pass, but it breaks 8 existing tests outside plan 22's paths that expect a card right after u01-1 (u01-1 has sound pairs, so the drill now comes first): src/client/session-controller.test.ts ("plans from the state that includes the last event"), src/app/session/session-loop.test.tsx (4), src/app/session/session-feel.test.tsx (3). The fix is test-only: complete the drill (controller.completeSound / click through it) before expecting the first card. May plan 22 edit those three test files?
Options: A: plan 22 edits the three test files, test-only, plans 09 and 14 are merged so there is no other owner (like the 07/06 entry); B: a separate follow-up PR updates them, landed together with plan 22 (two PRs, main red between them unless merged as a pair); C: drop step 2 from plan 22 (product.md's placement stays unbuilt).
Recommendation: A, it's test-only and the behaviour change is already decided.
State: resolved by the orchestrator: A. Plan 22 edits the three test files, test-only (plans 09 and 14 are merged; no open plan owns them). Plan 23 also adds an end-handler test in session-loop.test.tsx, so whichever merges second rebases and keeps both. The P4 note goes in the PR body; P4 wins over the plan's verify line. (orchestrator, 2026-10-01 02:37) Earlier: plan paused. Step 1 is committed (11aa344) and pushed; step 2 is set aside as .claude/review-assets/22-learning-pace/step2.patch in the main checkout (`git apply` it in the worktree to resume), the worktree is clean. Also for the PR body: on the replayed 2026-10-01 guest, extras run out at +186 s and P4's "unless nothing else is left" then gives u01-2 inside 10 minutes, against the plan's verify line; built per P4.

## 23 save-login · 2026-10-01 02:52
Question: The log-in screen (`/save?mode=login`, and the gate's "I already have an account" state) has the title "Log in" but still shows the save sub-line "Your progress is saved on this device only. Add your email and it follows you to any phone, tablet or computer." Neither the mockup nor A4 gives a log-in sub-line; review #74 (design) marks it blocking because it reads as sign-up to a returning user. What should the sub-line say in log-in mode?
Options: A: a log-in sub-line, e.g. "Enter the email you saved your progress with. We'll send you a 6-digit code." (one string in `src/components/save-progress/copy.ts`, passed through EmailStep; Bjarne may reword); B: no sub-line in log-in mode (no new copy, the title sits closer to the field); C: keep the save sub-line as shipped in #74 (no change, the misleading text stays).
Recommendation: A. A returning user is told what to type and what happens next, and it is one string in one file; B is the fallback if no wording is wanted.
State: decided: A, sub-line "Enter the email you saved your progress with. We'll send you a 6-digit code." in log-in mode and the gate's "I already have an account" state, in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 18 e2e · 2026-10-01 03:32
Question: axe finds two serious violations in app code that plan 18 doesn't own (plan 24 owns `src/components/**`), so step 9 ("no serious or critical violations") can't be met by e2e alone. (1) Home, selected minutes option: the small line under the number (`src/components/home/minutes-option.tsx:50`, `opacity-90` on `text-brand-ink` over `bg-brand`) has contrast 4.45 at 12 px, 4.5 needed (measured in Chromium, light). (2) Every Base UI dialog on WebKit (seen on the leave-session sheet): Base UI's focus guards render as `span[data-base-ui-focus-guard][role="button"]` without an accessible name on Safari only, axe rule `aria-command-name`. Who fixes (1), and is (2) accepted as a library quirk?
Options: A: plan 24 (or a small UI PR) drops `opacity-90` from the selected option's small line, and (2) stays excluded in the e2e axe helper as a known Base UI behavior (the guards are focus traps, not controls); B: also fix (2) in `src/components/ui` (needs a wrapper or a Base UI upgrade, more work, may not be possible without patching the library); C: accept both and keep both exclusions.
Recommendation: A. (1) is a one-class change with no visible difference; (2) is the library's deliberate Safari behavior and an exclusion scoped to that one selector hides nothing else.
State: decided: A. Drop `opacity-90` on the selected minutes option's small line and remove that exclusion from `e2e/axe.ts`; the Base UI focus-guard exclusion stays (library behavior), in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 24 ui-pass · 2026-10-01 04:06
Question: The selected minutes option's small line ("min") is `opacity: .9` in round 5 (`.seg button[aria-checked="true"] small`) and in the app, which axe measures at 4.45:1 in light (4.5 needed). It is the only axe finding left on first visit, /closed, not-found, session, home, progress and settings. Same finding as "18 e2e · 03:32" (1); plan 24 owns the file. Keep the mockup's value or drop the opacity?
Options: A: drop `opacity-90` (one class in `src/components/home/minutes-option.tsx`, no visible difference, axe clean, plan 18's exclusion goes); B: keep the mockup's value and the exclusion.
Recommendation: A, as with `--ink-3` (04 ui-kit · 04:10): AA over a 10% opacity nobody sees.
State: decided: A, drop `opacity-90` on the selected option's small line, in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 24 ui-pass · 2026-10-01 04:06
Question: Progress says "Longest so far: 1 days" after the first day (`src/components/progress/streak-panel.tsx`). The mockup only has "Longest so far: 9 days".
Options: A: "Longest so far: 1 day" for 1 (the grammatical variant, like "You're 1 minute in."); B: other copy for a first day.
Recommendation: A.
State: decided: A, "Longest so far: 1 day" for 1, in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 24 ui-pass · 2026-10-01 04:06
Question: Lesson grammar notes with a table (unit 1, lesson 1: the vowel table "ä / like the a in cat / päev, aitäh") render inside the centred `--brand-soft` note with every cell centred and no column widths; at 375 px the rows are cramped and uneven (screenshot `03-new-lesson-full-light.png`). Round 5's note has no table, so there is nothing to match.
Options: A: left-align table cells, fixed letter column, small row gap (a styling rule for tables inside the grammar note); B: keep as is; C: rewrite such notes without tables (content).
Recommendation: A, it is the first screen a new learner reads.
State: decided: A, left-aligned cells, a fixed letter column and a small row gap for tables inside the grammar note, in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 24 ui-pass · 2026-10-01 04:06
Question: Round 5's dictation screen is the keyboard-open `.compact` variant: the prompt panel becomes one row (bold "Write what you hear" left, 56 px play button and "slow" right, 16 px padding). The app always shows the tall panel (label above a 72 px button), also with the keyboard open. The mockup shows `.compact` only on that one screen, so it is not clear whether every typed exercise should compact when the keyboard is up.
Options: A: dictation only, compact while the answer box has focus on phone; B: every typed exercise compacts with the keyboard; C: keep the tall panel.
Recommendation: A, it is what the mockup shows, and the tall panel plus the keyboard leaves little room for the answer on a small phone. Needs a check on a real iPhone.
State: decided: A, dictation only, compact while its answer box has focus on a phone, in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 24 ui-pass · 2026-10-01 04:06
Question: The home penguin's tap bubble (plan 24 step 1, words from started lessons as the spec says) sits above the penguin and on a phone covers the streak badge in the app bar for its 2 seconds (the home penguin is right under the bar). The bubble is `white-space: nowrap` as in round 6, so a long phrase from a later unit (about 35 characters and up) would run past a 375 px screen. Round 6 only shows the bubble on first visit and exercises with one-word texts.
Options: A: keep; B: on home only words up to about 20 characters and the bubble may wrap at the screen edge; C: bubble below the penguin on home.
Recommendation: B.
State: decided: B, on home only phrases up to about 20 characters, and the bubble may wrap at the screen edge, in plan 27 ui-follow-ups (one small UI PR, together with the other 24 items, the 18 axe item and the 23 log-in sub-line). (Bjarne, 2026-10-01)

## 24 ui-pass · 2026-10-01 04:06
Question: Progress week labels read "Sep 7, Sep 14, Sep 21" in the app and "7 Sep, 14 Sep, 21 Sep" in round 5. P14 says American English for app text, and "Sep 7" is the American order.
Options: A: keep "Sep 7" (P14); B: "7 Sep" as mocked.
Recommendation: A.
State: decided: A, keep "Sep 7" (P14). No change. (Bjarne, 2026-10-01)

## 25 retention · 2026-10-01 04:07
Question: PR #79, review round 1, one blocking finding outside the plan's Owns. The warning mail says "just log in once", but Better Auth's sign-out deletes the session row, and last activity (plan step 1) only reads events, existing sessions and createdAt. Warned Oct 1, logs in Oct 5, looks around without practicing, logs out: still deleted Oct 15. The login has to be recorded where sign-out can't remove it, in the session create hook in `src/server/auth/index.ts`, which plan 25 doesn't own.
Options: A: plan 25 may add a session `create.after` hook in `src/server/auth/index.ts` that sets `user.retention_warned_at` to null; no new column, but an account that logs in and out without practicing is still past the warn boundary and gets a new warning mail the next day, each time it does that. B: plan 25 may add a second nullable column `user.last_seen_at` (schema and migration), stamped by the same hook and counted in last activity; a login then counts for 12 months, exactly what the mail promises; costs one more column, and L11's export would need the field (contract change to `exportResponseSchema`) or a decision that it stays out. C: keep the code and change the mail copy to ask for a practice session instead of a login (copy decision; someone who only logs in is still deleted). Two review notes are also product or legal calls: should a ban outlive retention (a banned account is deleted after 12 months like any other and the address can sign up again), and should the delete run one day after the date the mail names (04:00 UTC is the evening before in the Americas).
Recommendation: B without the export field if that is acceptable, otherwise A: B is the only one where "log in once" holds without repeat mails.
State: decided: B without the export field. Plan 25 adds a second nullable column `user.last_seen_at` (schema and migration), stamped by a session `create.after` hook in `src/server/auth/index.ts` (plan 25 may edit that hook; plan 16's round 3 may touch the same file, rebase on conflict), and counts it in last activity. It stays out of the L11 export (no contract change). Bans outlive retention: the job never deletes a banned account, and plan 25 adds one sentence to the privacy page's retention section that banned accounts are kept to prevent signing up again (`src/app/privacy/retention-section.tsx`, plan 15 is merged). Delete timing stays as built. The fix round also takes the in-path notes listed before. (Bjarne, 2026-10-01)

## 16 admin-core · 2026-10-01 04:19
Question: PR #78 round 2 (after a clean fix round 1) left 3 new blocking findings, so E9's third round doesn't apply without your OK. (1) design: the delete confirm title "Delete <email>?" has no break point and overflows the dialog at 375 px (src/app/admin/users/user-actions.tsx:55). (2) security: the users query casts the lesson number from a learner-supplied event ref to int with no digit bound, so one guest event with ref "u99999999999-1" makes the admin users page error (src/server/admin/users.ts:54). (3) security: the 12-hour fresh sign-in (A5) covers /admin and /api/admin/** only; Better Auth's admin plugin still answers /api/auth/admin/* to an admin session up to 90 days old (src/server/admin/guard.ts:45, src/server/auth/index.ts:94).
Options: A: grant a third fix round for these three ((1) and (2) are inside plan 16's paths; (3) may need src/server/auth/index.ts, which plan 16 doesn't own (plan 03 is merged, no open plan owns it); no product, copy or legal question), then review and merge; B: merge as is and fix in a follow-up PR before Friday; C: leave #78 open.
Recommendation: A. All three are mechanical (break-words on the title, bound the digits or cast safely, apply the freshness check to the plugin routes or disable the ones the admin UI doesn't use), and invites and the public switch are what friends need on Friday. 17 (admin-analytics) waits on 16.
State: decided: A, a third fix round for the three findings; plan 16 may edit `src/server/auth/index.ts` for the admin plugin routes (plan 03 is merged; plan 25 may touch the same file, rebase on conflict). Then review and merge. (Bjarne, 2026-10-01)

## orchestrator docs PRs #81 #82 · 2026-10-01 06:45
Question: The plan files for tonight's new work can't merge without another review round. #81 (plan 27) had 2, then 1, then 1 blocking finding, each new: wrong owned paths, step 6's filter and fallback, step 5's verify missing the "stays tall" cases; round 4 always needs you (E9). #82 (plans 28, 29) had 2, then 1 new: the plans were dated 2026-10-02 instead of 2026-10-01. All are fixed and pushed (#81 97d2f01, #82 e1a2932); only the re-review and merge are waiting. Until then 27, 28 and 29 can't start; 28's dependencies (16, 25) are merged, so one slot is idle.
Options: A: allow one more review round for each; merge on 0 blocking, or if the new round finds only plan-text gaps, the orchestrator fixes them and merges without another round; B: one more round each, the normal rules after that; C: review them yourself.
Recommendation: A. They're plan files, not code; every finding so far was a precise plan-text gap and is fixed, and 28 and 29 are what you wanted done by morning.
State: decided: review rounds go on until both PRs are clean. A round that finds something blocking is followed by the fix and another round, with no cap; merge on 0 blocking. The same holds for every PR in the day run of 2026-10-01 (#83, 27, 28, 29, 30 and any fix PR): no round cap, nothing merges half fixed. E9 itself is unchanged, and a product, copy, legal or design question is still an `/escalate`. (Bjarne, 2026-10-01)

## 17 admin-analytics nav links · 2026-10-01 06:54
Question: The two new pages, `/admin/analytics` and `/admin/content`, have no link in the admin nav. The nav is `src/app/admin/admin-nav.tsx`, which plan 16 owns (merged in #78) and plan 17 doesn't. Who adds "Analytics" and "Content" to it, and five links don't fit one row at 375 px (three fill it today), so does the nav wrap or scroll sideways?
Options: A: 17 adds the two links and `flex-wrap` to `admin-nav.tsx` plus its test, in a fix round on its PR (two lines, but another plan's file and a small layout call); B: the same in plan 27 ui-follow-ups (the pages stay URL-only until it merges); C: leave them URL-only for the beta (free, but Bjarne has to type the addresses).
Recommendation: A, with the nav wrapping to a second row: plan 16 is merged so the file has no open owner, and the pages are of little use without links.
State: decided: B, with the nav wrapping to a second row. Plan 27 ui-follow-ups adds "Analytics" and "Content" to `src/app/admin/admin-nav.tsx` with `flex-wrap`, plus its test (plan 16 is merged; 27's Owns gains the two files). Until 27 merges the pages stay URL-only. (Bjarne, 2026-10-01)

## 17 admin-analytics metric definitions · 2026-10-01 06:54
Question: product.md names the analytics and content-quality numbers but doesn't define them, and there is no admin mockup. The PR is built with these: (1) "today" is the server's now read at the UTC offset of the latest event in the log, with the 4 am rollover; an event's day uses its own offset, as on the Users page. (2) Users counts guests and saved. Active means any event that day. (3) The funnel is nested (each stage needs all earlier ones). Invited: a user who came through an invite link (so users joining after the switch to public aren't in it). Started: any event. Lesson 1 done: the lesson event for u01-1. Saved: not a guest. Back next day: an event on exactly first day + 1. Active after 7 days: an event on first day + 7 or later. (4) Error rate: wrong answers / all answers per phrase (a typo counts as right), 5+ attempts and at least one wrong, worst 20. (5) Lesson drop-off: learners who started each lesson, in course order up to the furthest lesson anyone started. (6) New screen text: headings "Analytics", "Funnel", "Daily active users, 30 days", "Content quality", "Highest error rate", "Lesson drop-off"; labels from product.md plus "Phrase", "Attempts", "Wrong", "Error rate", "Started"; empty states "No phrases with 5 or more attempts and a wrong answer yet." and "No lessons started yet."
Options: A: keep all as built; B: keep, but change single definitions (name them; each is one SQL predicate or one string); C: "Invited" counts invite seats handed out (sum of max uses) instead of users who opened a link.
Recommendation: A for the beta: the definitions follow the Users page's day logic and the usual day-1 and day-7 retention reading, and the page is only for Bjarne.
State: decided: A, keep all definitions and screen text as built for the beta. (Bjarne, 2026-10-01)

## 18 e2e · 2026-10-01 07:10
Question: Twice in about 50 local e2e runs a learner page stayed on its Loading skeleton for good (once `/session` on WebKit, once `/` on Chromium, both right after a navigation while an events POST was in flight). The preview's log shows the page's `GET /` but no `GET /api/auth/get-session` after it, so either the request hung in the Worker (wrangler logs a request only when it completes) or the client never sent it. Not reproduced on demand, no trace. Should someone look at this before the beta, and who?
Options: A: a short investigation in `src/client` / `src/server/db/client.ts` (plan 20's per-request connection is the first suspect: a request cancelled by a navigation while it holds the connection), with `--repeat-each` on `e2e/offline.test.ts` and `--trace on` as the reproducer; B: wait and see whether CI's e2e job shows it (it retries twice and uploads traces on failure); C: ignore.
Recommendation: B now, A as soon as a trace exists; a reload fixes it for the learner and it was rare.
State: decided: A, investigate now, in a new plan 30 loading-hang (after 18, coder opus). It reproduces the hang with `--repeat-each` and `--trace on`, finds the cause, and fixes a clear cause with a regression test. If it can't reproduce it, or the fix is a design, contract or dependency question, it writes down what it found and escalates. (Bjarne, 2026-10-01)

## 18 e2e · 2026-10-01 08:09
Question: PR #83 round 2 left 2 new blocking findings, so E9's third round needs your OK. (1) tests: the delete-account e2e never checks the `rate_limit` table. Saving with a code writes a row keyed `email-otp:<email>` (src/server/auth/rate-limit.ts:35). It has no foreign key to `user`, so deleting the account leaves the email behind until the row expires. That's a test gap, and possibly a data-deletion gap the privacy policy should cover. (2) tests: a learner opening /admin/reports gets the 404 page, and no test runs axe on it (step 9, "axe on every page visited").
Options: A: grant round 3. Lead18 adds the axe check on the 404 page and a rate_limit assertion that matches how long those rows actually live (if they expire within minutes, assert that; if they outlive the account, the fix in `src/server/auth` belongs to plan 28's audit, not 18); B: merge #83 as is, (1) goes to plan 28 and (2) to a follow-up; C: leave #83 open.
Recommendation: A. Both are narrow test changes. The e2e suite is plan 18's whole value for the deploy, and (1) feeds plan 28.
State: decided: A, round 3 granted. Lead18 (restarted in the kept worktree .claude/worktrees/18-e2e) adds the axe check on the 404 page and a rate_limit assertion that matches how long those rows live; if they outlive the account, the fix in `src/server/auth` belongs to plan 28, not 18. Further rounds if round 3 isn't clean (see "orchestrator docs PRs #81 #82"). (Bjarne, 2026-10-01)

## orchestrator docs PR #86 · 2026-10-01 08:30
Question: The end-of-run docs PR (#86: blocked.md and the run log) had 1 blocking finding in round 1 (a State line my script filled with the wrong answer) and 1 new one in round 2 (the report left out the two "17 admin-analytics" entries). Both are fixed and pushed. Round 3 needs your OK (E9).
Options: A: one more round, merge on 0 blocking; B: merge as is after your own read; C: leave it open.
Recommendation: A. Until it merges, blocked.md stays uncommitted in the main checkout as the run rules intend.
State: decided: A, one more round, merge on 0 blocking. The PR also carries the State lines of the decision session of 2026-10-01 and the day run's start prompt. (Bjarne, 2026-10-01)

## C8 minor verbatim matches · 2026-10-01 07:10
Question: Stage C8 (#85) recorded six new minor verbatim matches in `content/pipeline/validation.md`, none blocking. Unit 01: the `u01-1` note "Once you know the letters, you can read any word aloud." (an 8-word run shared with a competing course's alphabet page) and the `c01-1-01` note "Works at any time of day, with anyone." Unit 04: `c04-2-03` "Ta ei räägi inglise keelt" (an example on a Talkpal page). Unit 11: `u11-1` shadow 2, `u11-3` shadow 1 and the first four rows of the `u11-1` clock table (printed phrasebooks and one textbook on the Internet Archive). Fix PRs, or leave them as minor?
Options: a) leave all six as minor; b) one small content PR rewords the two unit 01 English notes, the four Estonian matches stay; c) fix all six (changed Estonian lines need new audio).
Recommendation: a. The Estonian ones are stock sentences or a plain paradigm, like `c12-2-09` (C7 rerun unit 12 verbatim), and validation.md rates all six minor.
State: decided: a, leave all six as minor; no content change, the rows in validation.md stay as the record. (Bjarne, 2026-10-01)
