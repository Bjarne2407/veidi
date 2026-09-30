# 23 save-login

Wave 6 · depends on nothing · lane `ui` · branch `pr/23-save-login` · coder `sonnet`

## Goal

Saving and logging in behave as decided (A4, P5): a guest who ends the
first session early still sees the save prompt, "Log in" opens a real
log-in screen, an unknown email while invite-only gets a plain message,
and /save never links while guest events are still unsent (blocked.md
"10 event-sync 13:10").

## Owns

`src/app/save/**`, `src/components/save-progress/**`,
`src/app/session/session-loop.tsx` (the end handler only),
`src/app/_learner/after-session.ts`, `src/app/_learner/learner.tsx` (gate
scope only), `src/app/closed/page.tsx` and
`src/components/home/first-visit.tsx` (their log-in links only), their
tests, and `src/server/auth/email-otp.int.test.ts` (step 3's test only).

## Read first

- `docs/decisions.md` A4, P5; `docs/architecture.md` Guest to account.
- blocked.md "10 event-sync 13:10", "08 account-link-delete" entries.
- `src/components/save-progress/copy.ts`, `save-progress-with-auth.tsx`,
  `src/app/_learner/save-gate.ts`, `src/client/sync.ts`.

## Steps

1. Early end: a guest's end button (session top bar → "End the session?"
   → End) goes to `afterSessionHref(isGuest)` like Done; a saved user
   still goes home → verify: session-loop test for both.
2. Log-in mode: `/save?mode=login` (or the existing prop) titles the
   screen "Log in", has no "Not now", and after the code lands on home.
   `/closed` "Log in" and first visit's "I already have progress" link to
   it → verify: component tests for both entry points.
3. Unknown email while invite-only: the code is mailed to any address
   (the before hook answers the same whether or not the user exists), and
   `signup_closed` only fires in `user.create.before`, when the code is
   verified. So the message is shown only after a correct code, to the
   address's owner, and never at code request. Map that error to "There's
   no account with this email yet. Veidi is invite-only for now, ask the
   person who shared it for a link." Other errors keep "That didn't work"
   → verify: test with the mapped error; an integration test that
   requesting a code answers the same for a known and an unknown email.
4. /save flushes the guest outbox before linking and refuses to link
   while the flush fails, with the existing retry copy → verify: test
   where the flush rejects, then succeeds.
5. /save's sub-line shows the phrase count the page comment promises →
   verify: test.
6. Gate scope: home, session and progress are gated from day two;
   `/settings` (export, delete) and the legal pages stay open → verify:
   test that a day-two guest reaches `/settings` and its export.

## Done when

- A guest who taps End in the first session lands on /save with "Not now".
- Every entry point to log in shows "Log in", never "Save your progress".
- All six verifies pass; `pnpm test`, `pnpm test:int`, `pnpm lint` green.

## Commits

`feat(ui): save prompt when a guest ends early` · `feat(ui): log-in
screen` · `feat(ui): invite-only message for unknown emails` ·
`fix(ui): flush the guest outbox before linking` · `feat(ui): phrase
count on save` · `test(app): settings stay open past the gate`.
