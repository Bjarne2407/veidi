---
paths:
  - "src/domain/**"
---

# Domain rules

- Pure functions of their arguments. Time (`atMs`) and seeds come in as
  parameters; lint rejects `Date.now()`, `new Date()` and `Math.random()`.
- Replay must be deterministic: same events, same order by `(at, id)`, same
  state. Fuzz is seeded from the event id.
- Only `src/domain/srs.ts` imports `ts-fsrs`; nothing else sees its types.
- Types come from `src/contracts` (`z.infer`), never redeclared. Contracts
  are frozen: a missing field is an escalation, not an edit.
- Units in names (`dueAtMs`, `intervalDays`). The old app mixed ms and days.
- Throw only on broken invariants; everything else returns a value.
- Coverage floor 90% lines and branches on this folder (`pnpm test:cov`).
- Porting from `~/Nordakademie/5-semester-tartu/learn-estonian/app/`:
  behaviour unchanged unless the plan names the difference; list every
  difference in the PR body.
