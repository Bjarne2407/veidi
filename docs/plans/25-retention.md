# 25 retention

Wave 7 · depends on 20 · lane `server` · branch `pr/25-retention` · coder `opus`

## Goal

What the privacy policy promises runs from the beta on (L4, blocked.md
"orchestrator L4 retention job"): a daily job deletes guests after 30
days without activity and accounts after 12 months without activity,
with a warning email two weeks before an account goes.

## Owns

`src/server/retention.ts`, `src/server/retention*.test.ts`, the Worker
entry that adds a `scheduled` handler (e.g. `worker.ts` at the root, and
`wrangler.jsonc` `main` and `triggers.crons` only),
`src/server/db/schema.ts` (one new nullable column) and its migration,
the warning mail template next to the code mail in `src/server/mail.ts`.

## Read first

- `docs/decisions.md` L4, L8, A6; `docs/architecture.md` Retention.
- OpenNext Cloudflare docs in `node_modules/@opennextjs/cloudflare` on a
  custom worker entry with `scheduled`; Cloudflare's Cron Triggers docs.
- `src/server/mail.ts`, `src/server/db/schema.ts` (user, session, event).

## Steps

1. Activity: a user's last activity is the latest of their newest event,
   their newest session `updatedAt`, and `createdAt`. One SQL query per
   rule, run in batches → verify: integration test with seeded users on
   both sides of each boundary.
2. Rules as pure functions of (now, last activity, isGuest, warnedAt):
   guest ≥ 30 days → delete; account ≥ 12 months − 14 days and not warned
   since their last activity → warn and set `retention_warned_at`;
   account ≥ 12 months and warned ≥ 14 days ago → delete. Activity after a
   warning clears it → verify: unit tests for every branch, no clock or
   randomness inside.
3. Deleting reuses the account-delete path (events, reports, settings,
   sessions go with the user) → verify: test that nothing of a deleted
   user is left.
4. Warning mail, same designed template as the code mail. Subject: "Your
   Veidi account will be deleted in 2 weeks". Body: "You haven't practiced
   in almost a year, so we'll delete your account and progress on {date}.
   To keep it, just log in once before then. Nothing else to do. Head
   aega!" `{date}` is `retention_warned_at` + 14 days, the day the delete
   rule fires → verify: mail test with the dev logger; running the job
   twice on the same account sends one mail.
5. Schedule: a daily Cron Trigger calls the job from the Worker's
   `scheduled` handler; locally `wrangler dev --test-scheduled` runs it →
   verify: `pnpm preview` plus a `curl` to `/__scheduled` deletes a seeded
   stale guest (paste the output); `pnpm build:worker` green; the custom
   entry exposes no HTTP route that runs the job (`/__scheduled` exists
   only under `wrangler dev`).

## Done when

- Stale guests and accounts go, warned accounts get exactly one mail.
- The cron trigger is in `wrangler.jsonc` and works in the preview.
- `pnpm db:check`, `pnpm db:drift`, `pnpm test:int` green.

## Commits

`feat(server): retention rules` · `feat(server): retention job and
warning mail` · `feat(server): daily cron trigger`.
