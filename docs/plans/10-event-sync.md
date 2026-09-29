# 10 event-sync

Wave 3 · depends on 06 · lane `client` · branch `pr/10-event-sync` · coder `sonnet`

## Goal

No answer is ever lost. New events go into an IndexedDB queue first and
are sent from there, also after a reload. On load, the client fetches the
server log and merges it with the queue.

## Owns

`src/client/queue.ts`, `src/client/sync.ts`, `src/client/use-progress.ts`,
their tests.

## Read first

- `docs/architecture.md` (Bad connections, Two devices, API).
- `src/contracts/events.ts`, `api.ts`; `src/domain/reducer.ts`.

## Steps

1. `queue.ts` over `idb`: `enqueue(event)`, `pending()`, `ack(ids)`,
   schema-validated on read → verify: tests with `fake-indexeddb`,
   including a corrupted row being dropped and logged.
2. `sync.ts`: flush on enqueue (debounced), on `online`, on an interval,
   and on `pagehide` with `fetch(..., { keepalive: true })`; exponential
   backoff; batches of 200 → verify: tests with a mocked `fetch` that
   fails twice, then succeeds; nothing is acked before a 2xx.
3. Load: `GET /api/events`, union with pending queue by id, `replay` →
   verify: test that a pending event not yet on the server still shows in
   state.
4. `useProgress()` hook: state, `record(event)` (UUIDv7 id, enqueue,
   apply optimistically), sync status → verify: hook test.

## Commits

`feat(client): indexeddb event queue` · `feat(client): sync with retry and
keepalive` · `feat(client): load and merge` · `feat(client): progress
hook`.

## Done when

A test simulating offline → 5 answers → reload → online ends with 5 events
on the (mocked) server and identical state before and after.
