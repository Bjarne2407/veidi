# 21 legal-export

Wave 6 · depends on nothing · lane `server` · branch `pr/21-legal-export` · coder `opus`

## Goal

"Download my data" exports everything held about the person (L11,
blocked.md "15 legal-pwa", legal-B3). This is a contract change after 00,
approved like A15: the orchestrator starts it as a normal plan and the
contract edit is allowed in this plan only. Then PR #53 (privacy text,
Impressum, `MAIL_FROM` hello@), which promises this export, can merge.

## Owns

`src/contracts/api.ts` (`exportResponseSchema` and its type only),
`src/app/api/export/**`, their tests. The settings download only saves
the JSON; if it needs a change, escalate (24 owns the components).

## Read first

- `docs/decisions.md` L8, L11; blocked.md "15 legal-pwa" entries.
- `src/app/api/export/route.ts`, `src/server/db/schema.ts` (invite,
  report, session tables).

## Steps

1. Contract: extend `exportResponseSchema` with `invite` (code, label, or
   null), `reports` (id, itemId, category, note, context, createdAt,
   resolvedAt) and `sessions` (createdAt, lastUsedAt from `updatedAt`,
   expiresAt; never the token, IP or user agent) → verify:
   `pnpm typecheck`; a schema test rejects a session with a token.
2. `GET /api/export` fills them. Not the rate-limit counters (about an
   hour) or Cloudflare's logs → verify: integration tests for a guest and
   a saved account with an invite, two reports and two sessions, and a
   user with no invite, reports or extra sessions (`invite: null`, empty
   lists); the 401 without a session stays; the body parses with the
   schema.
3. Settings download still works → verify: `pnpm test` (the settings
   page tests stay green untouched).

## After merge (orchestrator)

Rebase #53 (`pr/legal-review`) onto main and drop its change to
`docs/plans/blocked.md` (take main's file: its "claims-ahead-of-code"
entry is already on main with State "decided: a"). Set the privacy page's
"Last updated" to the merge date. If the rebase changed more than those
lines, run `/review-pr 53` again. Then `scripts/merge-when-green.sh 53`.

## Done when

- The export holds account, invite, settings, events, reports and
  sessions; nothing else; no secret.
- #53 is merged.

## Commits

`feat(legal): export schema covers invite, reports and sessions` ·
`feat(legal): export invite, reports and sessions`.
