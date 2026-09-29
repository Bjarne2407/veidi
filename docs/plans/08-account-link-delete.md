# 08 account-link-delete

Wave 2 · depends on 03 · lane `server` · branch `pr/08-account-link-delete` · coder `opus`

## Goal

A guest who saves their progress keeps every event. "Delete my account"
removes everything at once. "Save your progress" UI: email field, then
6-digit code.

## Owns

`src/server/auth/link.ts`, `src/app/api/account/route.ts` (DELETE),
`src/app/api/export/route.ts`,
`src/components/save-progress/**`, `src/app/save/page.tsx`, their tests.

## Read first

- `docs/architecture.md` (Guest to account, Guest linking gotcha,
  Retention) and Legal checklist ("Working delete my account").
- `docs/design/mockups/round-5.html` screen 9 (save your progress).
- `src/server/auth/**` from 03.

## Steps

1. `onLinkAccount({ anonymousUser, newUser })`: move the guest's events and
   settings to `newUser` in one transaction over the Neon WebSocket pool,
   before Better Auth deletes the anonymous user → verify: integration
   test proves the event count is unchanged after linking and the cascade.
2. Linking into an account that already has events: union by event id →
   verify: test with overlapping and disjoint histories.
3. `DELETE /api/account`: `requireSession`, deletes user (cascade removes
   events, settings, sessions, reports) → verify: test counts rows in
   every table for that user before and after (all zero after).
4. Save-progress UI: email step, code step (6 boxes, paste support,
   `autocomplete="one-time-code"`), errors for wrong or expired code →
   verify: component tests; axe clean.
5. `GET /api/export`: `requireSession`, returns the user's profile, settings
   and all events as a JSON download (`Content-Disposition`) → verify:
   integration test; another user's events never appear.
6. Delete-account UI: in settings, confirm dialog, signs out and returns
   to first visit → verify: component test.

## Commits

`feat(server): keep guest events when linking` · `feat(server): merge
histories on link` · `feat(server): delete account` · `feat(server):
data export` · `feat(ui): save
progress flow` · `feat(ui): delete account`.

## Done when

The "nothing is lost to the cascade" test exists and is green.
