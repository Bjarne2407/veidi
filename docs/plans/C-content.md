# C content lane

Runs beside the app lane, one worktree and one fresh worker session per
stage, so validation never grades its own work (`docs/content.md`). Each stage is its own PR under `content/pipeline/` or
`content/`. The orchestrator starts a stage when the previous one merged.

## Rules for every stage

- Read `docs/content.md` (pipeline, copyright and the content rules for
  English speakers). They are binding.
- A stage reads only the previous stage's output file, plus the inputs its
  row lists. It never reads the reasoning of a later or earlier session.
- Every sentence, explanation and dialogue is written from scratch. No
  example sentence copied from a textbook, Keeleklikk or any other source.
- EKI lists stay in `content/_internal/` (gitignored). No list, no coverage
  number, no excerpt in any committed file.
- Old units in `~/Nordakademie/5-semester-tartu/learn-estonian/lessons/`
  are read-only input. Keep their item IDs where an item survives, so the
  ID lock stays meaningful.
- No references to Bjarne or Hamburg in committed content.
  `grep -ri "bjarne\|hamburg" content/ | grep -v '^content/pipeline/validation\.md:'` must find
  nothing unintended (`validation.md` quotes the command, so it is left out).
  German and *saksa* are allowed since P18: several home countries from all
  over the world, Germany among them, no notes for speakers of one language.

## C1 research · depends on 00 · `pr/C1-research` · coder `sonnet`

Output `content/pipeline/research.md`: grammar, vocabulary areas and
situations A1 and A2 require, each claim with a source (EKI, Harno exam
descriptions, Keeleklikk and textbook tables of contents, old units 1–7).
→ verify: a script counts claims without a source link and must print 0.

## C2 sequence · depends on C1 · `pr/C2-sequence` · coder `sonnet`

Input `research.md` only. Output `content/pipeline/sequence.md`: grammar
order with dependencies, which topics carry which grammar, for A1 and A2.
→ verify: every grammar point lists its prerequisites and none of them
comes later in the order (checked by a small script over a YAML block at
the end of the file).

## C3 curriculum map · depends on C2 · `pr/C3-curriculum` · coder `sonnet`

Input `sequence.md` and `src/contracts/content.ts`. Output
`content/pipeline/curriculum.md`: about 25 units, each with goal, topic,
grammar and vocabulary areas; units 1–12 are A1. Also finalise
`content/tags.json` (grammar `g:`, topic `t:`, sound `s:` tags).
→ verify: every grammar point from `sequence.md` lands in exactly one
unit; `pnpm content:check` passes on `tags.json`.

## C4, C5, C6 units · depend on C3 and 02 · `pr/C4-units-01-04`, `pr/C5-units-05-08`, `pr/C6-units-09-12` · coder `opus`

Input `curriculum.md`, the unit format, old units for 1–7. One fresh
session per unit inside the PR, one commit per unit
(`feat(content): unit NN <title>`). Each unit: 2–3 lessons, grammar note
from zero for English speakers, sound pairs, items with tags and lemmas,
cloze hints, a dialogue with questions, shadowing lines.
→ verify: `pnpm content:build` passes (validation, ID lock, audio for
every item); the grep above is clean.

## C7 validation · depends on C4, C5, C6 · `pr/C7-validation` · coder `opus`

Fresh sessions that never saw C3–C6's reasoning. Input: `curriculum.md`
and the unit JSON only. Output `content/pipeline/validation.md` with
findings per unit:

- Morphology: every Estonian word form through Vabamorf (EstNLTK, Python
  venv under `scripts/content/morph/`); unknown forms flagged.
- Sequencing: each phrase only uses grammar from its unit or earlier.
- Coverage of the EKI A1 list per unit (numbers stay in the gitignored
  `content/_internal/coverage.md`).
- English-speaker fit and the grep.
- Back-translation: a separate session translates the Estonian without
  seeing the English; mismatches flagged.
- No verbatim sentences from sources.

→ verify: `validation.md` has a section per unit. Findings do not get fixed
in C7. The orchestrator turns each unit with blocking findings into a fix
PR (`fix(content): unit NN …`) in a fresh session, then reruns C7 for that
unit.

## C8 verbatim gaps · depends on C7 · `pr/C8-verbatim` · general-purpose Opus

Finishes the open-web verbatim layer that the C7 rerun left partial
(validation.md "Open items", blocked.md "C7 rerun verbatim gaps"). Runs
from the main checkout, because the EKI lists in `content/_internal/` are
gitignored; findings are committed through a separate worktree on
`pr/C8-verbatim`.

- One fresh `general-purpose` Opus agent per unit (coder-opus has no web
  search), for units 01, 03–08, 11 and 12, each with a fresh search budget,
  English notes first, then items and dialogue lines.
- Each agent only records: exact or near-verbatim matches with URL, in
  that unit's Verbatim section of `validation.md`, plus what it searched.
  No fixes in C8.
- A new match becomes a fix PR `fix(content): unit NN verbatim` in a fresh
  session, like C7's fix PRs.

→ verify: every listed unit's Verbatim section says "complete" with its
search list; "Open items" no longer lists the verbatim layer.

## C9 content refactor · depends on 29 · four stages · coder `opus`, validation in fresh `general-purpose` Opus sessions

Spec: the State line of blocked.md "29 learning-design open items"
(decided by Bjarne on 2026-10-01) and findings 1 to 11 of
`docs/audits/2026-10-01-learning-design.md`. The numbers to beat are the
report's (section 2.1, the table in 2.2, and 3.3). Four stages, each
mergeable on its own, worked unit by unit as decided: C9a and C9d are one
PR each; C9b and C9c are one PR per unit (plus C9b's note check as its own
first PR), so a finished unit merges before Friday and the rest continues
after the beta. The orchestrator starts each PR as its own run:
`/content-stage C9a`, `/content-stage C9b note-check`, `/content-stage
C9b unit NN` (worktree and branch `pr/C9-b-unit-NN`), likewise `C9c unit
NN`, then `/content-stage C9d`. Branches are `pr/C9-<stage letter>-…` so
the hooks' `planIdFromBranch` (`/^pr\/(\d{2}|C\d)-/`,
`.claude/hooks/lib.mjs`) reads plan C9. The content-stage skill covers C9;
the orchestrator passes the C9 stage and the unit as the argument, and
the lead reads this section's stage and unit paragraph. Inside C9b and inside C9c the unit PRs run
one at a time in unit order (they share the lock, the generated file and
the audio); a C9b unit and a C9c unit may run side by side, and the second
to merge rebases and reruns `pnpm content:build`.

Capacity, from today's content (live items; at most 13 per lesson after
C9a; four lessons in units 6 to 12, see C9a step 4):

| Unit | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Items after C9a | 36 | 33 | 35 | 32 | 32 | 52 | 40 | 41 | 41 | 45 | 36 | 49 |
| Lessons | 3 | 3 | 3 | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Free slots | 3 | 6 | 4 | 7 | 7 | 0 | 12 | 11 | 11 | 7 | 16 | 3 |

A replacement with `removed: true` on the old item is slot-neutral; a
split takes one slot. The budget per unit for C9b and C9c is in their
sections; the decided work does not fit every single-use lemma into these
slots, so whatever a unit's budget leaves over is listed, not squeezed in
(see "Residual" under C9b).

Shared rules for C9:

- Item ids never change and never disappear: a replaced item stays with
  `removed: true`; an item may move to another lesson or unit and keep
  its id. Lesson ids `uNN-1` to `uNN-3` stay; a new lesson gets the next
  number (`u10-4`) and enters `content/ids.lock.json` through
  `pnpm content:build`. Dialogue ids stay.
- A new lesson needs every field of `lessonSchema`: title, situation,
  grammar note (in English, split from the parent lesson's note), sound
  pairs (reused from the parent lesson) and shadow lines taken from its
  own items' Estonian, so no new Estonian and no new audio in C9a.
- Off limits (other open plans): `src/server/db/client.ts`,
  `src/client/auth-client.ts`, `src/client/sync.ts`,
  `src/client/use-progress.ts`, `src/app/_learner/learner.tsx`,
  `src/app/session/session-entry.tsx` (30); `package.json`, the
  lockfile, `.gitignore` (31); `src/server/auth/**`, `src/app/invite/**`,
  `scripts/content/validate.ts`, the admin lint rule (32);
  `src/app/privacy/**` (33); `src/client/queue.ts`,
  `src/app/settings/settings-entry.tsx` (34). No change to
  `src/contracts/` and no new dependency.
- Tests that read the real content (`e2e/session.ts`,
  `src/client/session-controller.test.ts`,
  `src/server/admin/report-phrases.test.ts`,
  `scripts/simulate-learner.test.ts`) take the first lesson from
  `content.units[0].lessons[0]` or expect `u01-1` on day 1. Lesson `u01-1`
  stays first; nothing else in `src/` or `e2e/` names a real lesson id
  (domain tests use fixtures). A stage that breaks one of these tests owns
  that test file, test-only, and says so in its PR.
- Each stage's verify includes `pnpm content:check`, `pnpm content:build`,
  `bash scripts/ci-local.sh` and the grep from "Rules for every stage".
  Shape numbers come from `pnpm content:check --shape` (C9a adds it). The
  simulation `pnpm tsx scripts/simulate-learner.ts --summary` must show no
  daily profile with a longest gap above 5 and no profile starved that
  isn't starved in the report's 3.3 table; its output goes in the PR body.
- A naturalness judgement call is an `/escalate`, never a rewrite on a
  hunch (see "Escalate if").

### C9a structure · depends on 29 · `pr/C9-a-structure`

No new Estonian sentences; this is the stage that should merge before the
beta on Friday 2 October. Owns `content/unit-*.json`,
`content/ids.lock.json`, `content/tags.json`,
`content/pipeline/curriculum.md` (prose and YAML block),
`content/pipeline/sequence.md` (only if the clock move needs a
prerequisite change), `src/generated/content.ts` (build output),
`public/audio/**` (build output), `scripts/content/check.ts`, new
`scripts/content/shape.ts` with `scripts/content/shape.test.ts`, and new
`src/domain/reducer.content-change.test.ts` (test-only).

A lesson "introduces" a `g:` tag when it is the first lesson in course
order with a live item carrying that tag. Every count below is of live
items (`removed: true` excluded).

1. `pnpm content:check --shape` (new, in `shape.ts`, tested on a
   hand-built fixture): prints
   - per lesson: its item ids, the item count, the new lemmas, and a
     marker when its grammar note introduces a `g:` tag; plus an `ids`
     section with one `<lessonId> <itemId>` pair per line in course order
     (the format the "same lesson" diff of C9b and C9c reads; the fixture
     test pins two such lines exactly);
   - per item: its new-lemma count, flagged when 4 or more (decided item
     11 splits the four-new-word items; three is printed, not flagged);
   - per unit: the counts of `docs/audits/…` table 2.2 and the item count
     per `g:` tag, and for each of `g:modal-verbs`, `g:liking`,
     `g:place-words` and `g:genitive-possession` the count of items that
     also carry `g:time-expressions-cases`, `g:simple-past` or
     `g:future-with-present` (the fixture has one pattern item with a time
     tag and one without, counted 1);
   - the lemmas in exactly one item, grouped by the unit that introduces
     them, with a count per unit (the fixture's `c11-…` item placed in
     unit 6 has its single-use lemma listed under unit 6);
   - the items without a `t:` and without a `g:` tag.
   Items with `removed: true` are in no count, no lemma tally and no flag.
   Items count toward the unit and lesson they sit in, not the unit their
   id prefix names. A `words` entry that starts with a capital letter is a
   proper name: printed in its own per-unit list, never a lemma, never
   new, never single-use (the report's 380 leaves out 16 of them).
   `--strings` prints the sorted set of live `et`, `alt`, `cloze` and
   shadow strings, one per line; `--content <dir>` reads another content
   directory. `--shape` and `--strings` read content through
   `loadContent(dir)` and `loadLock(dir)` (`scripts/content/load.ts`,
   `ids.ts`) directly, not through `verifyContent()`, which takes no
   directory and isn't C9a's.
   The fixture test names each of these outputs and holds: one removed
   item whose lemma also appears in one live item (listed as single-use;
   the removed item in no lesson size and no flag); a lemma that appears
   only in a removed item (in no tally); an item with exactly 3 new lemmas
   (printed, not flagged) and one with 4 (flagged); a `c11-…` item placed
   in unit 6 (counted in unit 6); one lesson that introduces a `g:` tag
   next to one that doesn't (marker on the first only); one proper name
   in `words` (in the names list, in no lemma tally); one distinct live
   `et`, `alt`, `cloze` and shadow string and a removed item's string
   (`--strings` prints the first four, not the fifth); one live item
   without a `t:` tag and one without a `g:` tag, and one removed untagged
   item (the untagged lists hold the two live ones only); an earlier
   lesson whose only carrier of a `g:` tag is `removed` (the marker lands
   on the next lesson with a live carrier); a lemma first seen in a
   removed item (new in its first live item); `--shape` run through
   `--content <fixture dir>` prints the fixture's ids, not the real
   content's (negative control for `--content` on `--shape`). A second
   test runs over the real content: at most 13 live items per lesson, 3
   lessons in units 1 to 5 and 4 in units 6 to 12 (from C9a on), and 0
   live items without `t:` and 0 without `g:` (from C9a on), so a unit
   PR that pushes a lesson to 14 or adds an untagged item fails
   `ci-local.sh`. The test fails if
   `shape.ts` stops skipping removed items
   → verify: the test passes; run on main it prints 380 lemmas, 169 single-use, 60 items
   without `t:`, 16 without `g:` and the per-lesson sizes of the report's
   table (paste both outputs in the PR). C9b and C9c read every number
   they check from this output and don't edit `shape.ts`.
2. Tagging pass (finding 10): every live item gets a `t:` and a `g:` tag;
   `t:survival`, `t:social` and `t:culture-events` are either added to the
   A1 topics in `curriculum.md` or mapped to existing tags →
   verify: `--shape` prints 0 and 0; `node
   content/pipeline/check-curriculum.mjs` prints 0.
3. Clock and weekdays (finding 7): `c11-1-01` to `c11-1-07` (telling the
   time) and `c11-1-09` to `c11-1-13` (the question "Mis päev täna on?"
   and the weekdays that answer it), 12 items, move to unit 6, in or
   right after the numbers lesson; `g:clock-days-months` moves to unit 6
   in `curriculum.md` (prose and YAML). Staying in unit 11: `c11-1-08`
   (it needs unit 9's "mul on"), `c11-1-14` ("ülehomme",
   "nädalavahetus") and `c11-1-15` (its inessive "nädalas" is unit 8
   grammar), every `g:time-expressions-cases` item
   ("kell seitse", "esmaspäeval") and the dates and ordinals → verify:
   `node content/pipeline/check-curriculum.mjs` and `node
   content/pipeline/check-sequence.mjs` print 0; `--shape` shows the 12
   moved ids in unit 6, still lists `c11-1-08`, `c11-1-14`, `c11-1-15` and
   every `g:time-expressions-cases` item that is in unit 11 on main under
   unit 11 (seven such items sit in unit 12 on main and stay there), and every
   `g:clock-days-months` item sits in unit 6 or later.
4. Lesson split and rebalance (findings 2 and 6), as decided: units 10
   to 12 get exactly four lessons each; units 6 to 9 get a fourth lesson
   only where moving items between their three lessons can't bring every
   lesson to 13 items or fewer (unit 6 with the 12 moved items has 52, so
   four lessons of 13; units 7 to 9 have 40 or 41 items, so they need a
   fourth too); units 1 to 5 keep three lessons. No lesson has
   more than 13 items (unit 12's 49 items split 13, 12, 12, 12); `u01-1`
   stays the first lesson.
   New lemmas per lesson: at most 15 in every lesson (blocked.md "C9
   content-refactor capacity", decided: cap 15 everywhere, no lesson
   added for capacity). Moving items inside a unit doesn't change its
   total T of new lemmas, so the cap holds where T ≤ 15 × lessons; with
   today's totals that holds in every unit (the tightest are unit 1, 43
   in three lessons, so 15/14/14, and unit 6, about 50 in four after
   step 3); `--shape` gives the exact T per unit. Grammar-heavy lessons
   stay word-light as a soft rule: in each unit the lessons that
   introduce a `g:` tag take the fewest new lemmas of the unit wherever
   the cap still holds for the others, and the other lessons differ by at
   most 2 from each other (the spread rule). C9a moves no item to another
   unit and adds no lesson for this; the units, their T and the maximum
   reached go in the PR body. If a unit's T turns out above 15 × its
   lessons, the lead stops and escalates instead of adding a lesson, with
   this consequence stated: a lesson added to a unit after learners exist
   becomes every live learner's next lesson wherever they are
   (`lessonStatus` takes the first lesson without a progress entry,
   `src/domain/stats.ts:174`) and turns that unit's `unitStatus().done`
   false again (step 5, case 2) → verify: `--shape` shows exactly four
   lessons in each of units 6 to 12 (each of units 6 to 9 has more than
   39 live items) and three in units 1 to 5, max items per lesson ≤ 13;
   max new lemmas per lesson ≤ 15 in every unit; in every unit the
   lessons introducing a `g:` tag have the fewest new lemmas wherever the
   cap allows, and the spread rule held (each lesson's count pasted);
   `pnpm content:build` locks the new lesson ids; the simulation rule
   above.
5. Content-change replay test (`src/domain/reducer.content-change.test.ts`,
   fixtures only, the reducer and planner as they are on main): one event
   log replayed against content v1 and v2. Fixture layout: one unit with
   lessons A, B, then (v2 only) C, then D, in that course order; A's live
   items under v2 are only N and M, so no other card of A competes. The
   log finishes lesson A (event at `tA`), answers item X (in A under v1)
   on two days, answers item Y (in A under v1) once, answers item R (in A)
   once, and finishes lesson B (`tB`); `tA`, Y's answer and `tB` fall on
   three different day keys, and the log has no time events, so no lesson
   is overdue (P4). v2 has four named cases:
   1. *into a finished lesson*: item N is new in A; item M moves from
      lesson D, which the log never started, into A (N before M in A);
   2. *out of a finished lesson into an unstarted one*: X moves from A to
      a new lesson C that has no lesson event (what step 4 does when it
      fills the new fourth lessons of units 6 to 12);
   3. *into a lesson finished later*: Y moves from A to B;
   4. *removed*: item R in A is marked `removed`.
   The test pins today's values (each against `src/domain` as it is on
   main): for N and M a card in state `learning`, `inputMode` `"tiles"`,
   `introducedAtMs` and `dueAtMs` equal to `tA`, counted in `fresh` on
   `tA`'s day; `planNext` at a time after `tB` returns
   a plan whose `.activity` matches `{ kind: "card", id: N }`
   (`toMatchObject`; the full object also has `mode` and `isExtra`) (due learning cards come before a lesson that
   isn't overdue, `src/domain/planner.ts:193-196`), and no `planNext` call
   in the test ever returns a lesson activity for A; for X no card, X's
   answers in no day's `reviews` or `correct`, `lessonStatus(...)` returning
   `{ ok: true, lesson: C }` (no `unitStatus().done` assert: lesson D in
   the same unit is never started, so it is false either way);
   for Y a card introduced at `tB` with the answer before `tB` dropped
   (its day's `reviews` and `correct` drop under v2); for R no card served
   and R's answer gone from its day's `reviews` and `correct` under v2.
   It asserts the exact `fresh`, `reviews` and `correct` of every
   affected day under v1 and v2, and fails if the v2 fixture loses N →
   verify: the test passes; the PR body states in one sentence per case
   what a learner who finished A gets, worded from the pinned values (the
   streak reads `practiceMs` and is unaffected).
   Cases 2 and 3 lose answers: today's reducer only creates a card from a
   lesson event whose lesson holds the item now. So C9a's moves are safe
   only for logs that don't exist yet. Decided (blocked.md "C9
   content-refactor item moves", A, Bjarne 2026-10-01): C9a with its item
   moves merges before the first beta learner, Friday 06:00, or its moves
   wait (see below), and after C9a
   no C9 PR moves a live item to another lesson: C9b and C9c only add
   items and mark items `removed`, and a unit PR whose `--shape` shows an
   existing id in a different lesson than on main stops and escalates.
   Bjarne's own pre-beta progress (local and any deployed test accounts)
   loses the answers on moved items; the PR body says so.
6. No new Estonian and no new audio → verify: after `pnpm
   content:build`, `git diff --stat origin/main -- public/audio` is empty,
   and `pnpm content:check --strings` on the branch and the same command
   with `--content <dir>` pointed at main's `content/` (`git archive
   origin/main content | tar -x -C <tmp>`) produce identical output (`diff`
   of the two is empty; the commands and the empty diff in the PR body).
   Negative control, in the PR body: the same `diff` against a copy of
   main's `content/` with one `et` string changed is not empty, so
   `--content` is read.
7. Fresh-session check (a new `general-purpose` Opus session, not the
   coder): every moved item still only uses grammar from its new unit or
   earlier (C7's sequencing check), and every split grammar note still
   explains what its lesson's items use → verify: its findings in the PR
   body, 0 blocking (a blocking finding is fixed in another fresh coder
   session and checked again).

Merge timing, as decided (blocked.md "C9 content-refactor item moves",
A): C9a races Friday 06:00. If it merges before then, beta learners see:
lessons of at most 13 items, clock and weekdays after the numbers, units
6 to 12 in four lessons each, the same phrases and audio. If it isn't
merged by Friday 06:00, its item moves don't merge: they wait for a new
plan that changes the reducer so answers to moved items survive, and the
lead stops and reports instead of merging. The reason: under live
learners, step 5's case 2 (an answered item moved out of a finished
lesson into an unstarted one loses its answers and comes back as new)
and case 3 (an item moved into a lesson finished later loses the answers
before that lesson) lose progress, and case 1 (an item added to a
finished lesson arrives as a due learning card, tiles first, without the
lesson intro) changes what they're served. That reducer change is
another plan's path; the orchestrator writes its plan file when C9a
misses the deadline.

### C9b phrases, units 1 to 8 · depends on C9a · `pr/C9-b-note-check`, then `pr/C9-b-unit-NN`

New Estonian for units 1 to 8: recycling and chunks, the three-forms
notes and the overloaded items. First the note check as its own PR, then
one PR per unit in unit order, each with its own fresh coder session,
fresh validation session and verify, mergeable on its own. The note-check
PR owns `scripts/content/morph/check.py`, `scripts/content/morph/names.txt`,
`scripts/content/morph/not-nouns.txt`, the fixture runner
`scripts/content/morph/run-fixtures.sh` and its fixtures under
`scripts/content/morph/fixtures/`. Unit NN's PR owns
`content/unit-NN.json`, `content/ids.lock.json`,
`scripts/content/morph/names.txt` and `scripts/content/morph/not-nouns.txt` (only to add an entry it introduces, listed in its PR body; a C9b and a C9c unit running side by side: the second to merge rebases and keeps both lines),
`src/generated/content.ts`, `public/audio/**` and unit NN's C9 section in
`content/pipeline/validation.md`; commit `feat(content): unit NN
recycling and chunks`.

0. Note check (`pr/C9-b-note-check`, before any unit): `check.py` gains
   `--content <dir>` (default `content/`) and a defined exit code. Today
   `check.py` always exits 0; run on main it prints 0 unknown forms, 13
   unknown capitalised forms (names such as Omar, Priya and the country
   names in elative, Indiast, Austraaliast), 38 known proper names, 1
   `words` entry Vabamorf doesn't know as a base form (`c12-1-10` külla)
   and 6 `words` entries no analysed form can have (`aeglane` in four
   items whose forms are `aeglasem`/`aeglasemalt`, `öö` against `öösel`,
   `külla`). It exits 1 when any of these is non-empty: unknown forms;
   unknown capitalised forms not in a names list
   (`scripts/content/morph/names.txt`, new, seeded with main's 13, one per
   line; a unit PR that adds a name adds it there and lists it in its PR
   body); `words` entries not known as a base form; `words` entries no
   analysed form can have; wrong three-forms triples. Known proper names
   never set it. Main's seven `words` findings are handled in this PR, each
   listed in its body. `külla` → `küla` goes into `LEMMA_ALIASES` (the
   same direction as `pole` → `olema`: a `words` entry mapped to
   Vabamorf's lemma, looked up at `check.py:89` and `:133`). The other
   three normalise the analysed side instead, in a second map
   `ANALYSED_ALIASES` applied where `item_lemmas` is filled (`check.py:124`):
   an analysed lemma `aeglasem` or `aeglasemalt` also adds `aeglane`, and
   `öösel` also adds `öö`, to that item's lemmas (adds, never replaces, so
   an item using plain `öö` is unaffected). With both maps main exits 0. The missing-triple
   list (below) runs and affects the exit code only with `--forms-units`.
   It also checks every three-forms note: it reads the triple from the item's
   `note` (format fixed here: `base, genitive, partitive` after "Forms:")
   and synthesizes genitive and partitive singular of the base with
   Vabamorf (EstNLTK's `synthesize`). A form passes when it is among the
   synthesized variants (Vabamorf can return several parallel forms); a
   plural-only noun (no singular synthesized) is checked against the
   plural forms and its note says "plural only" → verify: `check.py
   --content scripts/content/morph/fixtures/forms-red` reports the
   wrong triple and a plural-only noun with a wrong form, and exits 1;
   `--content …/forms-green` (the same corrected, plus a noun with
   parallel Vabamorf forms and a correct plural-only noun, plus four
   alias items: `words: ["aeglane"]` with the form `aeglasem`, `words:
   ["öö"]` with the form `öösel`, `words: ["öö"]` with plain `öö`, and an
   item whose `words` holds the analysed lemma itself, `words:
   ["öösel"]` with `öösel`, which proves `ANALYSED_ALIASES` adds and never
   replaces; plus the numeral `viis` used as a number, which the
   missing-triple list must not list) reports nothing and exits 0; a red fixture item that starts with a misspelt
   capitalised word ("Aptek on seal.") exits 1, and a green one with a name
   from `names.txt` exits 0. Each exit-1 condition has its own red fixture
   directory under `scripts/content/morph/fixtures/` that triggers only
   that condition, exits 1, and whose output names the reported line and
   section: `exit-unknown` (a misspelt lowercase word), `exit-caps` (the
   misspelt capitalised item), `exit-base` (a `words` entry that is no base
   form), `exit-words` (a `words` entry no analysed form can have) and
   `forms-red` (the wrong triple). A separate `forms-missing` directory
   holds only a missing triple (a noun introduced in unit 1 whose first
   live item has no "Forms:" note) and nothing else that sets exit 1: it
   exits 0 without `--forms-units`, lists the noun and exits 1 with
   `--forms-units 01-01` (zero-padded, as unit PRs write it) and with
   `1-1`, and lists nothing and exits 0 with `--forms-units 2-2`.
   `scripts/content/morph/run-fixtures.sh` (bash 3.2, run by hand: CI
   has no Python and `.venv/` is gitignored) runs every fixture above with
   `scripts/content/morph/.venv/bin/python`, checks each exit code and
   that each red case's output names its line and section, prints one
   PASS or FAIL line per case and exits non-zero on any FAIL; without the
   venv it prints "no .venv: set it up per README" and exits 2, so it can
   never pass silently. It is a local gate: its command and full output
   go in this PR's body and in every C9b and C9c unit PR's body. Run on
   main, `check.py` reports no false positive on
   the existing triples (or lists each with the reason) and exits 0 (the
   command, its exit code and why in the PR body). It also lists every noun whose first live item in course order has no
   "Forms:" triple in its note. A noun is a lowercase `words` entry for
   which Vabamorf (base-form analysis, `disambiguate=False` as today) has
   a part-of-speech `S` reading whose lemma is the entry itself, and which
   is not in `scripts/content/morph/not-nouns.txt` (new, one entry per
   line with its reason after a `#`). That file holds entries used as
   another part of speech that Vabamorf also reads as a noun, such as the
   numeral `viis` (also "tune"); the note-check PR seeds it from main's
   run and lists every seeded entry in its body. A form like `kuus` whose
   `S` reading has another lemma (`kuu`) is no noun by this rule, with the unit it is introduced in, and takes a unit
   range (`--forms-units 1-8`) → verify: in `forms-missing` a noun without
   the note is listed and a noun whose first item is `removed` and whose
   first live item lacks the triple is listed; in `forms-green` neither
   is, and `viis` is not listed; run on main it prints the count of nouns without a triple
   per unit. Both fixture commands and outputs go in the PR body.

Each unit session gets the unit JSON, `curriculum.md`, the single-use
lemma list from `pnpm content:check --shape` (lemmas introduced in that
unit or earlier) with the current residual, its budget row below, and
the report's findings for that unit.

Budget for C9b (free slots from the capacity table; replacements are
slot-neutral):

| Unit | Free | Chunks | Getting around | Recycling items |
|---|---|---|---|---|
| 1 | 3 | 0 | 0 | up to 3, splits only (nothing before it to recycle) |
| 2 | 6 | 0 | 0 | up to 6 (unit 1's lemmas) |
| 3 | 4 | 2 | 0 | up to 2 |
| 4 | 7 | 2 | 0 | up to 5 |
| 5 | 7 | 2 | 0 | up to 5 |
| 6 | 0 | 0 | 0 | 0 (replacements only) |
| 7 | 12 | 0 | 4 to 6 | the rest |
| 8 | 11 | 0 | 4 to 6 | the rest |

A split of an overloaded item comes out of the unit's recycling slots.

1. Recycling (finding 1): every single-use lemma introduced in units 1 to
   7 gets a second and, where it fits the unit's grammar, a third phrase
   in a later unit. Each recycling item carries at least two single-use
   lemmas, and each chunk and getting-around phrase at least one, where
   the unit's grammar allows.
2. "mul on …" chunks (finding 4): two per unit in units 3 to 5, marked as
   chunks in the note (unit 6 has no free slot; "a few" is met with six).
3. Getting around (finding 8): tickets, directions (left, right, straight
   on), an address and spelling a name in units 7 and 8, 8 to 12 phrases;
   the doctor and the pharmacy, and the rest up to 15 to 25 in all, go to
   C9c in units 9 to 11, all where their grammar is available.
4. Overloaded items (finding 11): `u05-1-01`, `u05-1-02`, `c06-1-01`,
   `c06-1-02` and `c03-3-01` are replaced one for one by phrases with one
   new number (or a shorter phone number) each, and every other item in
   units 1 to 8 that `--shape` flags (4 or more new lemmas) is split; the
   old ones get `removed: true`. In a unit with no free slot (unit 6, and
   unit 12 in C9c) a flagged item is replaced one for one, or listed with
   the residual if that isn't possible. For each number a replaced row
   drops, the PR's `--shape` output shows the item that now introduces it
   and that no item became flagged by it. A dropped number is placed, in
   this order: in another replacement or split in the same unit; in one
   of the unit's recycling slots (unit 3 has 4 free, so `kaks`, `kolm`
   and `viis` from `c03-3-01` stay in unit 3); for unit 6, which has no
   free slot, in a recycling item of unit 7 or 8 (`kolmteist`,
   `neliteist`, `viisteist`, `nelikümmend`); otherwise it joins the
   residual, which may hold numbers and flagged item ids. Items with three
   new lemmas stay as they are.
5. Three forms (finding 5): every noun introduced in the unit gets its
   base, genitive and partitive as a "Forms:" triple in its first live
   item's note (a triple that today sits only in a lesson note is added
   there too, so step 0's check sees one format).
6. New words prefer uncovered A1-list lemmas (finding 9), read from
   `content/_internal/eki-a1.tsv` in the main checkout by absolute path;
   counts stay in `content/_internal/coverage-c9.md`, never committed (L7).
7. Lessons stay within C9a's lesson counts, 13 items per lesson and the
   budget row. New lemmas from new phrases count toward C9a's per-lesson
   rule, so they go where a lesson is below it. If a unit's new items
   can't fit, the lead stops at the budget and does not add a lesson (a
   further lesson is outside the decision).

Residual: the single-use lemmas introduced in units 1 to 7 that the
budget can't place (with the unit that introduced each), plus any dropped
number and any flagged item id that step 4 couldn't place or replace, are listed by
`--shape` after each unit PR and pasted in its PR body. The orchestrator
lists the final residual in the run report; no stage squeezes them in
and no lesson is added for them (blocked.md "C9 content-refactor
capacity", decided).

→ verify per unit PR: `pnpm content:check --shape` shows the unit within
its budget row, the single-use lemmas introduced in earlier units reduced
by the recycled ones (before and after numbers in the PR body), and the
residual listed; `bash scripts/content/morph/run-fixtures.sh` prints
only PASS lines and exits 0 (output in the PR body);
`scripts/content/morph/.venv/bin/python
scripts/content/morph/check.py` exits 0 (no unknown form in a new item and
no three-forms note that differs from Vabamorf's synthesis), and
`check.py --forms-units NN-NN` lists 0 nouns without a triple; `--shape`
still shows C9a's lesson counts, max items per lesson ≤ 13, C9a's
new-lemma rule held, and no live item in the unit flagged outside the
residual; the PR body lists
the "mul on" chunk ids (units 3 to 5) and the getting-around ids (units 7
and 8) with their count; the fresh validation session (morphology,
sequencing, back-translation without the English, English-speaker fit,
the grep) records its findings in the unit's section of `validation.md`
with 0 blocking. A blocking finding is fixed in a new fresh coder session
and the unit is validated again. Every id that exists on main stays in
the same lesson (C9b and C9c move nothing, step 5 of C9a, cases 2 and 3):
`pnpm content:check --shape --content <main dir>` and `pnpm content:check
--shape` on the branch, the `ids` sections (one `<lessonId> <itemId>`
pair per line) of both diffed, and the only added lines are new ids (the commands and the diff in the PR body);
an id in another lesson stops the PR and the lead escalates. The PR body
states, from case 1, that a learner who already finished a lesson gets
each item added to it as a due learning card, tiles first, without the
lesson intro; if the unit PR
would merge after the first beta learner exists and adds items to a
lesson, the lead escalates that before merge.

### C9c phrases, units 9 to 12 · depends on C9a and C9b's note check · `pr/C9-c-unit-NN`

Like C9b's unit PRs, one per unit for units 9 to 12, in unit order; it
may run beside C9b. Budget:

| Unit | Free | Getting around and health | Patterns | Recycling items |
|---|---|---|---|---|
| 9 | 11 | 3 to 6 | 0 | the rest |
| 10 | 7 | 2 to 4 | 0 | the rest |
| 11 | 16 | 2 to 3 | 9 | the rest |
| 12 | 3 | 0 | 3 | 0 |

Additionally:

- Getting around and health (finding 8): the doctor, the pharmacy and the
  rest of the 15 to 25 phrases (C9b's count plus C9c's lands in that
  range).
- Patterns back (finding 3): units 11 and 12 bring back want, must and can
  (`tahtma`, `pidama`, `oskama`), liking (`meeldima`), place words and the
  genitive with the time and past forms those units teach: at least
  three items per pattern across the two units, each counted item also
  carrying `g:time-expressions-cases`, `g:simple-past` or
  `g:future-with-present`.
- Single-use lemmas from units 8 to 11 get their second and third phrase
  in later units. Unit 11's and unit 12's own single-use lemmas that unit
  12's slots can't take join the residual.
- Overloaded items in units 9 to 12 (flagged by `--shape`, 4 or more new
  lemmas, `c11-3-11` among them) are split like C9b's, the old ones
  `removed`; items with three new lemmas stay.
- Every noun introduced in the unit gets its "Forms:" triple in its first
  live item's note, checked by C9b's note check.
- Lemmas that C9b's unit 8 PR newly introduces are recycled by whichever
  of C9b unit 8 and C9c's unit 9 merges second: it reruns `--shape` after
  its rebase and recycles them in its own unit or lists them in the
  residual.

→ verify per unit PR: as C9b's (`check.py --forms-units NN-NN` lists 0
nouns without a triple), the unit within its budget row, the residual
listed. After the last unit PR of C9b and C9c has merged, `--shape` prints
no single-use lemma from units 1 to 11 outside the residual, no flagged
live item outside the residual, and `g:modal-verbs`, `g:liking`, `g:place-words` and
`g:genitive-possession` each have a co-tag count (step 1) of at least 3
summed across units 11 and 12 (ids per pattern in the PR body).

### C9d validation · depends on C9b and C9c · `pr/C9-d-validation`

Fresh sessions that never saw C9a to C9c's reasoning, like C7 and C8: one
per changed unit for the open-web verbatim layer (`general-purpose`
Opus, from the main checkout, as in C8), plus one whole-course pass for
sequencing and the shape numbers. Records findings only, in
`validation.md`; a blocking finding becomes a fix PR in a fresh session
(`fix(content): unit NN …`), then that unit is checked again. → verify:
every changed unit's C9 section in `validation.md` says "complete" with
its search list; the simulation rule above; `--shape` numbers in the PR
body next to the report's.

## Escalate if

A finding is a judgement call about naturalness ("grammatical but odd").
Log it in `docs/plans/blocked.md` for Bjarne rather than rewriting on a hunch.
