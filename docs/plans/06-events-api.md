# 06 events-api

Wave 2 · depends on 03 · lane `server` · branch `pr/06-events-api` · coder `sonnet`

## Goal

`POST /api/events` stores a batch idempotently; `GET /api/events` returns
the user's whole log. `GET/PUT /api/settings` for minutes and retention.

## Owns

`src/app/api/events/route.ts`, `src/app/api/settings/route.ts`,
`src/server/events.ts`, `src/server/settings.ts`, their tests.

## Read first

- `docs/architecture.md` (event table, API, two devices, Workers limits).
- `src/contracts/events.ts`, `api.ts`; `src/server/auth/guard.ts`.

## Steps

1. `POST`: `requireSession`, Zod-parse the batch (max 200 events, `at`
   not more than 5 min in the future), insert with
   `ON CONFLICT (id) DO NOTHING`, return inserted count → verify:
   integration tests for unauthenticated (401), bad payload (400), happy
   path, same batch twice inserts once.
2. Accept `keepalive` requests (`text/plain` body from `sendBeacon`-style
   flush) → verify: test posts with `text/plain`.
3. `GET`: all events for the session user ordered by `(at, id)` → verify:
   test with two users sees only own events.
4. Settings `GET`/`PUT` with Zod, upsert → verify: tests.
5. CPU budget: a 200-event insert is one statement → verify: test asserts
   one query via a Drizzle logger spy.

## Commits

`feat(server): store event batches` · `feat(server): keepalive flush` ·
`feat(server): read event log` · `feat(server): user settings`.

## Done when

- Every handler calls the guard (lint rule passes).
- Integration tests green in CI.
