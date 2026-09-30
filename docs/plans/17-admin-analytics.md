# 17 admin-analytics

Wave 8 · depends on 16 · lane `server + ui` · branch `pr/17-admin-analytics` · coder `sonnet`

## Goal

Admin sections 4 and 5 from `docs/product.md`: analytics tiles, funnel, 30-day
active users chart, and content quality. Ships in the beta (P10,
2026-10-01); nothing is cut.

## Owns

`src/app/admin/analytics/**`, `src/app/admin/content/**`,
`src/server/admin/analytics.ts`, `src/server/admin/content-quality.ts`,
their tests.

## Read first

- `docs/product.md` Milestones (admin items 4 and 5).
- `src/server/db/schema.ts`, `src/contracts/events.ts`.

## Steps

1. Tiles: users, active today, active 7 days, answers today, open reports
   → verify: integration test with seeded events.
2. Funnel: invited → started → lesson 1 done → saved → back next day →
   active after 7 days → verify: test with a seeded cohort of known shape.
3. Daily active users, 30 days, one shadcn chart (Recharts) in a client
   component → verify: component test with fixture data.
4. Content quality: phrases with the highest error rate (5+ attempts),
   lesson drop-off → verify: tests.

## Commits

`feat(admin): analytics tiles` · `feat(admin): funnel` · `feat(admin):
daily active chart` · `feat(admin): content quality`.
