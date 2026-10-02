---
paths:
  - "content/**"
  - "scripts/content/**"
---

# Content rules

- `docs/content.md` and `docs/plans/C-content.md` are binding.
- Item ids are stable forever. Fixing a phrase keeps its id; retiring one
  sets `removed: true`. `content/ids.lock.json` enforces it.
- Everything written from scratch; no sentence copied from any source.
- EKI lists stay in `content/_internal/` (gitignored). No list, excerpt or
  coverage number in a committed file.
- No references to Bjarne, German, Hamburg or Germany:
  `grep -ri "bjarne\|german\|saksa\|hamburg" content/ | grep -v '^content/pipeline/validation\.md:'` must be clean.
- A naturalness judgement call ("grammatical but odd") goes to
  `docs/plans/blocked.md`, never rewritten on a hunch.
- `pnpm content:check` after every change.
