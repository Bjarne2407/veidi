# 46 admin-people-reports

Wave 10 · depends on 45 · lane `server + ui` · branch `pr/46-admin-people-reports` · coder `sonnet`

Second of the three control-room plans (decision UX9). Runs beside 47;
the two own different paths, also inside `src/app/admin/parts/` (see
"Owns").

## Goal

The People page becomes one table an admin can search, filter and sort,
with each person's last 30 days as a strip of day cells. The Reports
page becomes a list of report groups with the picked one next to it,
showing what is needed to fix the content: the English, the lesson, the
item id, who reported, what they typed.

Decided by Bjarne on 2026-10-02 (decision UX9); nothing here is
reopened:

- The reference is `docs/plans/45-admin-dashboard-mockup.html`, pages
  People and Reports. Its CSS is the spec; its numbers are invented.
- Copy is the mockup's words plus the strings quoted in this file.
  Anything else is missing copy: `/escalate`.
- A report shows who sent it. The admin already sees every person's
  email and activity on the People page, so this shows nothing new.
- The paths stay `/admin/users` and `/admin/reports`.

Not part of this plan: the shell and the shared parts (45, merged), the
Content and Invites pages (47), a bulk-resolve route or any other
contract change, paging (the lists render in the browser, as today),
reopening a resolved report from the page.

## People

- Head: "People", a search field ("Search email or invite") and a
  segmented control "All {n}", "Saved {n}", "Guests {n}", "Banned {n}".
  Search matches the email and the invite label, anywhere, ignoring
  case. Search and filter work together and run in the browser.
- One table in one panel. Above it on the left "Click a column to sort.
  Sorted by {column}." and on the right the legend "0 min" to "15+ min
  a day".
- Columns: Person (the email, or "Guest"; a banned person has the tag
  "Banned" after it), Invite (the label, "–" without one), Joined
  ("1 Oct"; with the year when it is not this year), Last 30 days,
  Streak, Days, Answers, Unit, Last active, and a "···" button.
- Last 30 days: 30 day cells ending today, the level by that day's
  practice minutes (the parts' level function). A day's minutes are its
  `time` events' `ms` summed and rounded up, so any practice is at
  least 1 minute and a day with 1 ms is level 1. Days before the person
  joined are blank, not empty cells. A person's first day is the day
  the account was created (decided by Bjarne on 2026-10-02): the app
  day of `user.created_at`, read like an event at `todayCte`'s offset
  with the 4 am rollover. Known and accepted: someone who practised as
  a guest and saved a day later has an account created on the day they
  saved (`src/server/auth/link.ts` moves the guest's events to it), so
  their guest day is blank in the strip although the events exist.
  Hovering a cell shows the date and "{m} min, {a} answers", or
  "nothing".
- Last active: "Today", "Yesterday", "{n} days ago" by app days, "Never"
  without an event. Streak and Unit show "–" at 0 and before the first
  lesson.
- Streak: the app days in a row that earned a petal, a day's `time`
  events' `ms` summed to at least 180,000 (P5 as amended on 2026-10-02,
  the same edge as the domain's `hasPetal` in plan 49); today without
  it yet does not break the streak. Moved here from plan 49 on
  2026-10-03 (Bjarne), so 49 runs beside this plan.
- Sorting: a click on a column header sorts by it, a second click turns
  the direction; the sorted header shows "↓" or "↑" and carries
  `aria-sort`. Every column sorts except Last 30 days and the button.
  Start: Last active, newest first, people without an event last.
- The "···" button (accessible name "Actions for {name}") opens a menu
  with "Ban" or "Unban" and "Delete…". Delete opens the confirm dialog
  the page has today. Both call the routes the page calls today.
- Nobody matches: one row "No one matches."
- Below `lg`: no table. One row per person: name and Last active on the
  first line, the 30-day strip on the second, the "···" button at the
  end. Search and filter stay; sorting is Last active.

## Reports

- A group is the reports on one item that are in the same state (open or
  resolved); a report without an item is its own group. Counts
  everywhere are groups.
- Head: "Reports" and a segmented control "Open {n}", "Resolved {n}",
  "All". Start: Open. "All" lists open groups first. Within a state the
  group with the newest report is first.
- `lg` and up: the list in a panel on the left (5 of 12 columns), the
  picked group on the right (7 of 12). The first group is picked on
  load. Below `lg`: no list; every group of the tab is drawn in full,
  one panel under the other.
- A list row: the title, how long ago its newest report came (the parts'
  formatter), the category label, and the tag "{n} reports" from two on.
- The title of a group: the Estonian phrase (`lang="et"`); the item id
  when the item left the content; for a report without an item the
  first line of its note, or the category label when the note is empty.
- The picked group, top to bottom:
  - The title, the English under it, and on the right "Play audio" (only
    when the item has a clip) and "Mark resolved". A resolved group
    shows "Resolved {date}" in place of the button.
  - Facts: Kind (the category label; several kinds joined by ", "),
    Where ("Unit {u} · {lesson title}", only with an item), Item (the id
    in a code chip and "Copy id", which reads "Copied" for two seconds),
    Answers ("{p}% wrong in {n} attempts", all time, only from one
    attempt on).
  - One card per report, newest first: who (the email; "Guest · {invite
    label}"; or "Guest"), when ("Today, 12:41", "Yesterday, 21:07",
    "27 Oct, 19:30", in the browser's zone), the note or "No note.", and
    the facts Exercise ("Word tiles", "Typing", "Gap", "Dictation" for
    tiles, produce, cloze, dictate), Typed, Page, Version. A fact
    without a value is left out.
- "Mark resolved" resolves every open report of the group through the
  existing `PATCH /api/admin/reports/[id]`, one request per report, then
  refreshes. If one fails the page refreshes anyway and shows what is
  still open.
- "Play audio" plays the item's clip (the path from `itemsFor`) with the
  kit's audio button or its hook; no slow mode.
- No group in the tab: "No open reports.", "No resolved reports." or "No
  reports yet."

## Owns

- `src/app/admin/users/**` and `src/app/admin/reports/**`, with tests.
- `src/server/admin/users.ts`, `reports.ts`, `report-phrases.ts` (it
  goes once nothing imports it) and their tests; new files in
  `src/server/admin/` for this plan's queries, with `.int.test.ts`.
- `e2e/report.test.ts`: only the lines that read the admin inbox.
- In `src/app/admin/parts/`: the day cell with its level function and
  the report grouping, a new prop where one is needed; nothing that is
  there changes.

Off limits: every other part. The segmented control, the track row and
the reach chart are plan 47's to extend; the panel, the tag and the
formatters are closed to both plans, and a change one of them needs is
an `/escalate`. Also not owned: the rest of `src/app/admin/**`,
`src/app/api/admin/**`, `src/contracts/**`, `src/components/**`
(imported only).

## Read first

- The mockup's People and Reports pages, both sizes, both themes.
- `docs/decisions.md` P5 (a day counts from 3 minutes of practice).
- `docs/plans/45-admin-shell-overview.md` ("The shell", `parts/`,
  `itemsFor`).
- `src/server/admin/users.ts` (the day and streak SQL, one statement)
  and `reports.ts`; `src/app/admin/users/**`, `reports/**` with tests.
- `src/components/kit/audio-button.tsx`.
- `.claude/rules/ui.md`, `.claude/rules/db.md`, `.claude/rules/tests.md`.

## Steps

1. People query. `listUsers` also returns, per person, the practice
   minutes and the answers of each of the 30 app days ending on the
   page's one today (`todayCte`), null for the days before the person's
   first day (the account's creation day, as defined under "People"),
   and the day of the last event; the streak counts a day from 180,000
   ms of `time` events. Still one statement → verify:
   integration test with a person whose account was created on today
   minus 5 (24 nulls, then 6 cells: the creation day through today), an
   event on the day before the account was created not in the strip, a
   day with two sessions summed, an answer just before the 4 am
   rollover counted on the day before, and a person without events (no
   nulls from the creation day on, every cell 0 minutes and 0 answers,
   no last event day), and the streak over a day of 1 minute, one of
   179,999 ms and one of exactly 180,000 ms (only the last counts).
2. People table at `lg`: columns, strip, sorting, menu → verify:
   component tests for the start order, a click and a second click on
   Streak, `aria-sort`, people without events staying last, the menu's
   Ban and Unban requests and the delete dialog, the banned tag.
3. Search, filter and the phone rows → verify: component tests for a
   search in the middle of an email, a search on an invite label, search
   plus "Guests", the counts in the control, "No one matches."; the
   `.ssr.test.tsx` still shows the rows are not rendered on the server.
4. Reports query. `listReports` also returns the reporter (the email,
   null for a guest, and the invite label) in the same statement. A
   second function returns attempts and wrong answers, all time, for a
   list of item ids; wrong is a `wrong` result only, an `almost` counts
   as an attempt and not as wrong, as in `phraseErrorRates` → verify:
   integration tests for a saved reporter, a guest with an invite, a
   guest without one, and the answer stats of an item with no answers,
   of an item with one ok, one almost and one wrong answer (3 attempts,
   1 wrong, worked out by hand in the test), and of two ids in one call
   that each keep their own counts.
5. Reports page: groups, tabs, list and picked group, the phone layout
   → verify: component tests for the grouping on the page (two open
   reports on one item are one row with "2 reports"), each of the three
   title cases, the tabs' counts, picking a row, "Copy id" turning to
   "Copied", every empty state, a fact left out when it has no value.
6. Resolving and audio → verify: component tests that "Mark resolved" on
   a group of two sends two PATCH requests and refreshes once, that one
   failed request still refreshes, and that "Play audio" is absent
   without a clip; `bash scripts/e2e.sh e2e/report.test.ts` passes;
   screenshots of both pages at 1280 and 390 wide, light and dark, next
   to the mockup, paths in the PR body.
7. CPU, as plan 45 step 7, for `/admin/users` with 500 seeded users and
   `/admin/reports` with 200 reports → verify: the numbers in the PR
   body.

## Commits

`feat(admin): people activity per day` · `feat(admin): people table` ·
`feat(admin): people search and filter` · `feat(admin): report reporter
and answer stats` · `feat(admin): report groups` · `feat(admin): resolve
a group, play the clip`.

## Done when

- Both pages match the mockup at 1280 px and work at 390 px.
- Ban, unban, delete and resolve do what they did before, through the
  same routes.
- A day under 3 minutes of practice doesn't count for the Streak
  column (step 1).
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:int`,
  `pnpm knip` and `bash scripts/local-gate.sh` are green, output in the
  PR body.
