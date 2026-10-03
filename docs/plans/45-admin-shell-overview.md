# 45 admin-shell-overview

Wave 10 · depends on nothing open (main at 9fb5dea or later) · lane `server + ui` · branch `pr/45-admin-shell-overview` · coder `sonnet`

First of three plans that turn the admin into a control room (decision
UX9). This one builds the shell every admin page sits in and the new
overview page. Plans 46 (people, reports) and 47 (content, invites) start
when this one is merged and rework the other four pages.

## Goal

Today `/admin` opens on the sign-up switch, every list is one column of
grey cards, and the numbers an admin wants first are two clicks away.
After this plan `/admin` is an overview that shows what users are doing
(who practised, how much, when, how far they got, what goes wrong) and
what needs the admin (open reports, invites running out), inside a shell
with a side navigation.

Decided by Bjarne on 2026-10-02 in the session that drew the mockups
(decision UX9); nothing in this list is reopened:

- The reference is `docs/plans/45-admin-dashboard-mockup.html`. Open it in
  a browser: the side navigation works, there is a Desktop / Phone and a
  Light / Dark switch. Its CSS is the spec for sizes, colours and
  spacing, and every value in it is an existing token. Its numbers are
  invented.
- Navigation, in this order: Overview `/admin`, Reports `/admin/reports`,
  People `/admin/users`, Content `/admin/content`, Invites
  `/admin/invites`. "People" is only the label; the path and the code
  keep "users". `/admin/analytics` goes; its tiles, funnel and chart
  move into the overview.
- Width: the admin is the one place wider than `--w-page`. The shell is
  at most 1280 px.
- Tables have a hairline (`--rule`) between rows. An exception to
  "panels, not borders", for the admin only.
- Everything is the last 30 days ending today; there is no global range
  switch. Two exceptions are all time (decided by Bjarne on
  2026-10-03): the funnel "From invite to habit" and "How far people
  got", here and on the Content page. Their queries keep having no date
  filter.
- Every admin page works on a phone in one column.
- Copy is the mockup's words plus the list under "Copy" below. Anything
  else is missing copy: `/escalate`.

Not part of this plan: the Reports, People, Content and Invites pages
(46, 47; here they only move into the shell, unchanged inside), a
contract change, a new dependency, a schema change, cohort charts, CSV
export, impersonation.

## The shell

- `lg` and up: a side bar 216 px wide on `--paper-2`, the page next to
  it on a 12-column grid with 16 px gaps. Side bar from top: wordmark
  "Veidi admin", the five links (the current one on `--paper`), and
  pinned to the bottom the status box and "Back to the app" (`/`).
- Below `lg`: wordmark, then the five links as one horizontally
  scrolling row of pills (44 px high); the status box sits under the
  page's panels. Panels stack in one column.
- The Reports link carries a count badge: the number of open report
  groups (open reports counted once per item; a report without an item
  counts as one). No badge at 0.
- Status box: the sign-up switch with the mode next to it as text,
  "Invite only" when off and "Public" when on (the words the page has
  today), and "Mail today {n} of 270" with a track. Turning the switch on opens a
  confirm dialog first; turning it off does not.
- The four other pages render inside the shell exactly as they are
  today. `/admin`'s old content (switch, invite form, invite list) moves
  as it is to `/admin/invites`.
- The layout awaits `requireAdminPage()` before it calls the status
  function, never beside it, so a caller who is refused costs no
  statement. `/admin` and `/admin/invites` keep their own
  `requireAdminPage()` call.
- The admin uses the app's self-hosted font. Nothing from the mockup's
  `<head>` is copied (L6: no third-party requests).

## The overview

Top to bottom, as in the mockup. "Today" is the one app day of
`todayCte` in `src/server/admin/analytics.ts`; a day is `EVENT_DAY`.

A session (decided by Bjarne on 2026-10-02): the app writes one `time`
event per card, lesson, sound drill or dialogue (`flushTime` in
`src/client/session-controller.ts`), so one `time` event is a slice,
never a session. A session is a run of one user's slices in which each
slice starts (`at` minus `ms`) at most 5 minutes after the slice before
it ended (its `at`); a longer break starts a new session. It runs from
its first slice's start to its last slice's `at`, it ended at that last
`at`, and its minutes are the sum of its slices' `ms`.

1. Head: "Overview", and on the right the date and time the page was
   loaded, in the browser's zone ("Friday 30 October, 14:32").
2. Four tiles, each with a sparkline of the last 14 days:
   - Active today: distinct users with an event today. Line under it:
     the same count 7 days ago, as "up from {n} last {weekday}", "down
     from {n} last {weekday}" or "same as last {weekday}".
   - Answers today: `answer` events today. Under it "{p}% right" (ok
     and almost count as right), or "No answers yet" at 0.
   - Minutes today: the sum of `time` events' `ms` today, rounded to
     whole minutes. Under it the same comparison as Active today.
   - People: every `user` row. Under it "{n} joined this week" (created
     on today or the 6 days before). Its sparkline is the running total.
     The day an account was created is the app day of
     `user.created_at`, read like an event at `todayCte`'s offset with
     the 4 am rollover (a `user` row has no `offset_min`); plan 46 reads
     it the same way for its strip.
3. "Answers a day, 30 days": one stacked bar a day, right below, wrong
   on top (`--brand`, `--wrong`), with the legend "Right", "Wrong". A
   segmented control switches to People (distinct users a day) and
   Minutes (practice minutes a day); those are single bars in `--brand`
   and the title becomes "People a day, 30 days" or "Minutes a day, 30
   days". Hovering a day shows its date and numbers. Recharts, in the
   browser only, with the screen-reader table the current chart has.
4. "From invite to habit": the funnel of `analyticsFunnel`, all time,
   each stage with its count, a bar as a share of Invited, and from the second
   stage on "{p}% of the step before". Where the number it divides by is
   0, the share is "0%" and the bar is empty.
5. "When people practise": 7 rows (Mon to Sun) by 24 hours. A cell is
   the number of sessions (as defined above) of the last 30 days that
   ended in that hour of that weekday, in the learner's own time (the
   last slice's `at` plus its `offset_min`). Five shades: empty, then
   four equal steps up to the
   busiest cell. Under it "Busiest: {weekday} around {HH}:00." for the
   busiest cell (on a tie the earliest weekday, then the earliest hour);
   no line while there are no sessions. Hovering a cell
   shows weekday, hour and count.
6. "How far people got": one bar per lesson in content order, grouped by
   unit with the unit number under each group; the bar is the number of
   distinct users with a `lesson` event for it, all time (`lessonStarts`
   as it is). Every lesson is drawn,
   also the ones nobody started. Line under it: "People who started
   each lesson, units 1 to {N}." Link "Content".
7. "Hardest phrases": the three worst of `phraseErrorRates` over the
   last 30 days (decided by Bjarne on 2026-10-02), each with the
   Estonian (`lang="et"`), the English, "{n} attempts", the error rate
   and a `--wrong` bar. `phraseErrorRates` has no date filter today;
   this plan makes it count only answers of the 30 app days ending on
   `todayCte`'s today (step 4). The 5 attempts are counted in those 30
   days. The Content page calls the same function, so it shows 30 days
   too from this plan on; plan 47 adds its "All time" switch. Empty: the
   existing sentence "No phrases with 5 or more attempts and a wrong
   answer yet." Link "Content".
8. "Latest sessions": the five sessions (as defined above) that ended
   last. Per row the person (email, or "Guest"), how long ago it ended,
   and "{m} min, {a} answers · unit {u}", plus " · started a new
   lesson" when the session has a `lesson` event. A session's answers
   and lesson events are the user's events between its first slice's
   start and its last slice's `at`. Minutes round up to at least 1. The
   unit is the person's furthest unit (decided by Bjarne on
   2026-10-03): the highest unit they have a `lesson` event for, as
   `current_unit` in `src/server/admin/users.ts` computes it. Without a
   `lesson` event the " · unit {u}" part is left out. Empty: "No
   sessions yet." Link "People".
9. "Open reports": the three newest open report groups: phrase (or, for
   a report without an item, the first line of its note), English, how
   long ago, and "{category}, {n} reports · Unit {u} · {lesson title}"
   (", {n} reports" only from two on; the unit and lesson only with an
   item). Empty: "No open reports." Link "All reports".
10. "Invites": the four newest invites that are not revoked, each with
    label, "{uses} of {max}" (", full" when used up) and a bar. Link
    "New invite" to `/admin/invites`.

"How long ago": "{n} min ago" under an hour and never less than "1 min
ago", "{n} hours ago" ("1 hour ago") under a day, then "Yesterday", then
"{n} days ago", by the clock, worked out in the browser.

Below `lg` the tiles sit two by two without sparklines, then: Open
reports, the answers chart, Latest sessions, the funnel, When people
practise, How far people got, Hardest phrases, Invites.

## Copy

Everything visible in the mockup's Overview page and side bar, the
strings quoted above, and:

- Confirm dialog for turning sign-up on: title "Let anyone sign up?",
  text "Everyone with the address can start, without an invite link.",
  buttons "Cancel" and "Turn on".
- The side bar's `aria-label` stays "Admin". The switch's accessible
  name is "Anyone can sign up".

## Owns

- `src/app/admin/layout.tsx`, `layout.int.test.ts`, `admin-nav.tsx`,
  `admin-nav.test.tsx`, `page.tsx`, `page.int.test.ts`,
  `access-switch.tsx`, `access-switch.test.tsx`.
- `src/app/admin/invites/` (new): `page.tsx` and `page.int.test.ts`,
  and the moved `create-invite-form.*`, `invite-actions.*`,
  `invite-list.*`, `invite-rows.tsx`. Moved with `git mv`, changed only
  in their imports.
- `src/app/admin/analytics/**`: the route goes (no `page.tsx` stays
  there); a piece that is reused moves into `src/app/admin/overview/`.
- `src/app/admin/overview/` (new): the overview's panels, one exported
  component per file, with their tests.
- `src/app/admin/parts/` (new): what more than one admin page uses, one
  export per file, with tests: the admin panel (14 px radius, 16 px
  padding, header with title and link), the segmented control, the tag,
  the day cell and its level function (0, 1 to 3, 4 to 7, 8 to 14, 15+
  minutes), the label-value-track row, the lesson reach chart, the "how
  long ago" and date formatters, the report grouping (pure). Plans 46
  and 47 import these. Each may add a prop only to the parts its own
  "Owns" names (46: the day cell and the report grouping; 47: the
  segmented control, the track row and the reach chart) and changes
  nothing that is there. The panel, the tag and the formatters are
  closed to both.
- `src/server/admin/analytics.ts` and its tests, and new files in
  `src/server/admin/` with their `.int.test.ts`: the overview's queries
  and `content-items.ts` (step 2). One SQL statement per function.
- `src/server/admin/content-quality.ts` and its test: only the 30-day
  filter in `phraseErrorRates` (step 4).
- `src/server/auth/send-budget.ts`: `BUDGET_MAX` becomes an export.
  Nothing else in that file.
- `e2e/invite-gate.test.ts`: only the lines that open the admin and flip
  the switch.
- `src/app/admin/content/shape.ts` and `shape.test.ts`: `lessonRows`
  returns every lesson (step 5); `src/app/admin/content/page.tsx` only
  if that changes a call.

Off limits: `src/app/admin/reports/**`, `src/app/admin/users/**`, the
rest of `src/app/admin/content/**`, `src/app/api/admin/**`,
`src/contracts/**`, `src/components/**`.

## Read first

- `docs/plans/45-admin-dashboard-mockup.html` in a browser, both sizes,
  both themes.
- `src/app/admin/**` as it is, with its tests and `test-helpers.ts`.
- `src/server/admin/analytics.ts`, `users.ts` (the day and streak SQL),
  `content-quality.ts`, `reports.ts`, `access.ts`.
- `src/server/auth/send-budget.ts` (`budgetAllKey`).
- `.claude/rules/ui.md`, `.claude/rules/db.md`, `.claude/rules/tests.md`.
- Plan 16 step 5 and its PR: a Workers Free request has 10 ms CPU, which
  is why lists and charts render in the browser only.

## Steps

1. Shell status and routes. One server function returns the open report
   group count, the sign-up mode and today's mail count (the
   `rate_limit` row of `budgetAllKey(now)`, 0 without a row) in one
   statement. Move the access page to `/admin/invites`; `/admin` keeps a
   placeholder heading until step 6. Delete the `/admin/analytics` route
   at the end of step 6, not before → verify: integration test for the
   status function (no reports, two open reports on one item plus one
   without an item gives 2, a resolved one is not counted, a mail row
   for today and one for yesterday, the mode "invite" and the mode
   "public"); `page.int.test.ts` of both pages
   passes the existing guard helpers.
2. Item lookup. `itemsFor(ids)` in `src/server/admin/content-items.ts`
   returns per known id the Estonian, the English, the unit number, the
   lesson id and title, the lesson's position in its unit (1-based) and
   the audio path from the generated `audio` map (null without one),
   reading `@/generated/content` without a zod parse, as `phrasesFor`
   does → verify: unit test with a real id, an unknown id and an empty
   list.
3. The shell. Side bar at `lg`, pill row below, status box with the
   switch (confirm on turning on) and the mail line, badge on Reports,
   "Back to the app". The current link is marked with `aria-current`
   → verify: component tests for the nav (badge at 0 and at 3, current
   link per path), for the switch (on asks first and sends nothing on
   Cancel, off sends at once); `layout.int.test.ts` passes its guard
   cases and now also spies on the status function: 0 calls for each of
   the four denied callers, 1 for a fresh admin, the way
   `analytics/page.int.test.ts` counts with `allQueries` on main (its
   comment "The layout has no query" goes);
   `e2e/invite-gate.test.ts` passes through
   `bash scripts/e2e.sh e2e/invite-gate.test.ts`.
4. Overview queries, each one statement with an integration test on
   seeded events whose expected numbers are worked out by hand in the
   test:
   - daily activity: 30 rows, oldest first, with people, right, wrong
     and minutes; days without events are zeros. Test: events on both
     sides of the 4 am rollover and of the 30-day edge, an `almost`
     counted as right, two users with different `offset_min`.
   - people: the total, joined this week, and the running total for
     each of the last 14 days. Test, with the creation day read as
     defined under the tile: an account created at 03:59 local on today
     minus 6 (its app day is today minus 7, not this week) and one at
     04:00 (this week), an account created after midnight UTC that is
     still today by the app day, and one account on each side of the
     14-day edge of the running total.
   - practice hours: weekday (1 = Monday) and hour with a count, only
     cells with sessions. Test: a session of several slices counts
     once, in the hour of its last slice; a session ending at 23:30 UTC
     with `offset_min` 180 lands on the next weekday at 02:00.
   - latest sessions: as defined above. Every seeded session has
     several slices. Test: a guest and a saved user, a session with a
     lesson event, answers just outside the window not counted, more
     than five sessions, a break of 4 minutes between two slices staying
     one session with the minutes of both, a break of 6 minutes making
     two, two users practising at the same time staying apart, a
     person whose furthest unit is 3 practising unit 1 reviews (unit 3),
     and a person without a `lesson` event (no unit).
   - newest invites: four, newest first, revoked ones left out.
   - `phraseErrorRates`, the 30-day filter: an answer on each side of
     the 30-day edge, and an item with 5 attempts of which only 4 are
     inside the 30 days left out. Its existing cases pass with their
     answers seeded inside the 30 days.
   → verify: `pnpm test:int` output for the new files.
5. Parts. Build `src/app/admin/parts/` as listed under Owns.
   `lessonRows` returns every lesson of the content, 0 where nobody
   started → verify: unit tests for the level function at each edge, the
   grouping (two reports on one item, one without an item, a resolved
   and an open report on the same item stay apart), the "how long ago"
   formatter at 20 seconds ("1 min ago"), 59 minutes, 60 minutes, 23
   hours, 24 hours and 3 days, and `lessonRows` with a lesson nobody
   started.
6. The overview page and its panels, in the browser only where a panel
   is a chart or a grid of cells. The page runs its queries in one
   `Promise.all` → verify: component tests per panel with fixture data,
   including every empty state named above and the chart's three modes;
   `page.int.test.ts` for the guard: none of the page's queries runs for
   the four denied callers, each runs once for a fresh admin; the
   analytics route is gone: the route table `pnpm build` prints has no
   `/admin/analytics`, and `rg "admin/analytics" src e2e` prints
   nothing, both shown in the PR body; `pnpm dev:up`, then screenshots
   of `/admin` at 1280 and at 390 wide in light and dark next to the
   mockup, paths in the PR body.
7. CPU. In the OpenNext preview with 500 seeded users and 30 days of
   events, measure the server time of `/admin` the way plan 16's PR did
   → verify: the numbers in the PR body; over 10 ms CPU means moving the
   costly panel's rendering to the browser, and saying which.

## Commits

`feat(admin): shell status, invites route` · `feat(admin): item lookup`
· `feat(admin): side navigation shell` · `feat(admin): overview queries`
· `feat(admin): shared admin parts` · `feat(admin): overview page`.

## Done when

- `/admin` shows the ten parts above with real data, and each empty
  state on an empty database.
- The five links work at 390 px and at 1280 px, and the four other pages
  render inside the shell.
- `/admin/analytics` answers 404 and nothing links to it.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:int`,
  `pnpm knip` and `bash scripts/local-gate.sh` are green, output in the
  PR body.
