# 47 admin-content-invites

Wave 10 · depends on 45 · lane `server + ui` · branch `pr/47-admin-content-invites` · coder `sonnet`

Third of the three control-room plans (decision UX9). Runs beside 46;
the two own different paths, also inside `src/app/admin/parts/` (see
"Owns").

## Goal

The Content page shows where the content is off in a form an admin can
act on: the hardest phrases with their English, lesson and open
reports, which exercise types go wrong most, what people report, and
how far people get. The Invites page becomes a one-line form and a
table with a status per invite.

Decided by Bjarne on 2026-10-02 (decision UX9); nothing here is
reopened:

- The reference is `docs/plans/45-admin-dashboard-mockup.html`, pages
  Content and Invites. Its CSS is the spec; its numbers are invented.
- Copy is the mockup's words plus the strings quoted in this file.
  Anything else is missing copy: `/escalate`.

Not part of this plan: the shell, the shared parts and the sign-up
switch with its confirm dialog (45, merged; reused here), the People and
Reports pages (46), a contract change, editing content from the admin
(A9).

## Content

- Head: "Content" and on the right "Phrases with 5 or more attempts".
- "Hardest phrases", 8 of 12 columns: a table with Phrase (Estonian with
  `lang="et"`, the English under it; the item id when the item left the
  content), Lesson ("2.3": unit number, then the lesson's position in
  the unit), Attempts, Wrong (the rate and a `--wrong` bar), Reports
  ("{n} open" as a link to `/admin/reports`, counting open reports on
  that item, or "–"). At most 20 rows, worst rate first, the order
  `phraseErrorRates` has today.
- A segmented control "30 days" / "All time" on that panel, 30 days
  first. It is a link that sets `?range=all`; the page reads it on the
  server. The two panels beside the table are always 30 days.
- "Wrong answers by exercise, 30 days": one row per mode, in the order
  Dictation, Typing, Gap, Word tiles (dictate, produce, cloze, tiles),
  with the share of wrong answers, "{n} answers" and a `--wrong` bar. A
  mode without answers shows "–" and an empty bar.
- "Reports by kind, 30 days": one row per category in the report
  sheet's wording, most first, with the count and a bar as a share of
  the largest. All five kinds are listed, also at 0.
- "How far people got", full width, all time like the overview's (UX9,
  2026-10-03): the parts' lesson reach chart with
  "Unit {n}" under each group, and on the right of the title "People
  who started each lesson. Biggest drop: after unit {u}, lesson {l}."
  The drop is the largest fall in people from one lesson to the next in
  content order, counting only pairs whose later lesson somebody
  started (since plan 45 the chart also lists lessons nobody started,
  and the fall to those is not a drop); the first such pair on a tie.
  The second sentence is left out while fewer than two lessons were
  started, and while that largest fall is 0 or less.
- Empty table: the existing sentence "No phrases with 5 or more attempts
  and a wrong answer yet."
- Below `lg`: one column. The table becomes rows: phrase and English,
  then lesson, attempts and the rate on one line, the bar, the reports
  link.

## Invites

- "New invite", 8 of 12 columns: one row with the label field
  (placeholder "Label, for example Uni course"), the uses field (starts
  at 1, 1 to 1000) followed by "uses", and "Create invite". Same request
  and the same limits as today.
- Next to it, 4 of 12 columns: "Anyone can sign up" with the switch from
  plan 45 (same component, same confirm) and under it "Off: only people
  with an invite link can start. Turning it on asks you to confirm."
- A table of every invite, newest first: Label, Used ("{uses} of {max}"
  and a bar), Created ("14 Oct"), Status, and the actions.
- Status: "Revoked" when revoked; else "Full" when uses reached max;
  else "Almost full" from 90 % on; else "Active".
- Actions: "Copy link" (reads "Copied" for two seconds; if the clipboard
  refuses, it reads "Copy failed" for two seconds), "Revoke", and "Show
  people" / "Hide people". A revoked invite has only the last one. A
  full invite keeps "Copy link" and "Revoke".
- "Show people" opens a row under the invite with everyone who joined
  through it, oldest first: the email or "Guest", and "joined {date}".
  An invite nobody used shows "Nobody yet." there. Several invites can
  be open at once.
- No invite yet: "No invites yet." in place of the table.
- Below `lg`: the form's fields stack, and each invite is a block:
  label and status, the used line with its bar, the created date, the
  actions.

## Owns

- `src/app/admin/content/**` and `src/app/admin/invites/**`, with tests.
  Plan 45 created `invites/` and touched `content/shape.ts` and the
  30-day filter in `content-quality.ts`; it is merged when this plan
  starts.
- `src/server/admin/content-quality.ts` and its tests; new files in
  `src/server/admin/` for this plan's queries, with `.int.test.ts`.
- In `src/app/admin/parts/`: the segmented control, the track row and
  the reach chart, a new prop where one is needed; nothing that is
  there changes.

Off limits: every other part. The day cell and the report grouping are
plan 46's to extend; the panel, the tag and the formatters are closed
to both plans, and a change one of them needs is an `/escalate`. Also
not owned: `src/app/admin/page.tsx` and `src/app/admin/overview/**`
(the overview's call of `phraseErrorRates` stays as it is),
`src/server/admin/access.ts` (read only: the invite list
already carries `createdAt`), `src/app/admin/access-switch.tsx` (used
as it is), the rest of `src/app/admin/**`, `src/app/api/admin/**`,
`src/contracts/**`, `e2e/**`.

## Read first

- The mockup's Content and Invites pages, both sizes, both themes.
- `docs/plans/45-admin-shell-overview.md` ("The shell", `parts/`,
  `itemsFor`).
- `src/server/admin/content-quality.ts`, `access.ts`;
  `src/app/admin/content/**`, `src/app/admin/invites/**` with tests.
- `src/components/report/report-sheet.tsx` for the category wording.
- `.claude/rules/ui.md`, `.claude/rules/db.md`, `.claude/rules/tests.md`.

## Steps

1. Content queries, one statement each. `phraseErrorRates` counts the
   30 app days ending on `todayCte`'s today since plan 45. It gets an
   optional range argument: left out it is those 30 days, so the
   overview's call compiles and behaves unchanged; `"all"` is all time.
   It also returns the number of open reports per item. New: wrong
   share and answer count per mode, 30 days; report count per category,
   30 days by `created_at`, read at `todayCte`'s offset with the 4 am
   rollover as plan 45 reads `user.created_at` → verify: integration
   tests with an answer on each side of the 30-day edge, a report
   created on each side of it, an `almost` not counted as wrong, an
   item with an open and a resolved report (1 open), a mode without
   answers, a category without reports.
2. Hardest phrases table with the range link → verify: component tests
   for the lesson label ("2.3" for the third lesson of unit 2), an item
   that left the content, the reports link and the "–", the empty
   sentence; an integration test of the page for `?range=all` and for an
   unknown `range` value falling back to 30 days.
3. The two side panels and the reach chart with its drop sentence →
   verify: unit tests for the drop (a clear largest fall, a tie, fewer
   than two lessons started, two lessons with the same number of people
   giving no drop sentence, people 10, 9, 9, 0, 0 giving "after unit 1,
   lesson 1" and not the fall to the unstarted lessons, a later lesson
   with more people than the one before giving no sentence), component
   tests for a mode at "–" and for
   all five kinds at 0.
4. Invites form and sign-up panel → verify: the existing form tests
   pass against the one-row form; a component test that the panel uses
   the switch from 45.
5. Invites table: status, actions, people rows, the phone blocks →
   verify: component tests for each of the four statuses including 9 of
   10 as "Almost full" and 10 of 10 as "Full", "Copy link" turning to
   "Copied" and to "Copy failed" when the clipboard rejects, a revoked
   invite having only "Show people", opening two invites, "Nobody
   yet.", "No invites yet."; the `.ssr.test.tsx` still shows the rows
   are not rendered on the server.
6. Screenshots of both pages at 1280 and 390 wide, light and dark, next
   to the mockup, and CPU as plan 45 step 7 for `/admin/content` and
   `/admin/invites` with 500 seeded users → verify: paths and numbers in
   the PR body.

## Commits

`feat(admin): content queries by range, mode and kind` · `feat(admin):
hardest phrases table` · `feat(admin): exercise, report kind and reach
panels` · `feat(admin): invite form and sign-up panel` · `feat(admin):
invites table`.

## Done when

- Both pages match the mockup at 1280 px and work at 390 px.
- Creating, copying and revoking an invite and flipping the switch do
  what they did before, through the same routes.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:int`,
  `pnpm knip` and `bash scripts/local-gate.sh` are green, output in the
  PR body.
