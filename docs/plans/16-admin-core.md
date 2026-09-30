# 16 admin-core

Wave 7 · depends on 07, 12, 20, 23 · lane `server + ui` · branch `pr/16-admin-core` · coder `sonnet`

## Goal

`/admin` for role admin only, with the first three sections from `docs/product.md`
in priority order: access, reports inbox, users. All of the admin ships in
the beta (P10, 2026-10-01): friends get their invite links from here on
Friday.

## Owns

`src/app/admin/**`, `src/app/api/admin/**`, `src/server/admin/**`, their
tests.

## Read first

- `docs/product.md` Milestones (admin list) and Architecture (Admin, Access
  control, Workers limits).
- `src/server/access.ts`, `src/server/reports.ts`, guards from 03.

## Steps

1. Layout and guard: `requireAdmin` in the layout's server component and
   in every admin route handler. Shorter admin sessions (A5): an admin
   page or route needs a sign-in (the session's `createdAt`) from the last
   12 hours. Older: pages redirect to plan 23's log-in screen for a fresh
   code, `/api/admin/**` answers 401 with a reason →
   verify: tests for guest, user, admin, and an admin with a 13-hour-old
   sign-in.
2. Access: invite-only ↔ public switch; create invite (label, max uses),
   copy link, revoke; list who joined per invite → verify: integration
   tests for each route.
3. Reports inbox: open first, phrase, category, note, context, mark
   resolved → verify: tests.
4. Users: label or email, guest/saved, joined, last active, streak, days
   active, answers, current unit; delete and ban → verify: tests; the
   list query is one SQL statement.
5. CPU: render the three pages against 500 seeded users and measure
   server time in the OpenNext preview → verify: under 10 ms CPU, or move
   the table rendering to the client and note it in the PR.

## Commits

`feat(admin): guarded layout and fresh admin sign-in` · `feat(admin): access and invites` ·
`feat(admin): reports inbox` · `feat(admin): users`.
