# Blocked

Questions the overnight run could not decide. Newest at the bottom. Format:

```
## NN slug · YYYY-MM-DD HH:MM
Question: …
Options: …
Recommendation: …
State: plan paused | worked around (how)
```

## 04 ui-kit · 2026-09-30 03:50
Question: The font (step 2) has to be applied on `<html>` in `src/app/layout.tsx`, which 04 doesn't own (15 owns the root metadata there).
Options: a) 04 adds the import and `className` on `<html>` only; b) leave the font unapplied until 15.
Recommendation: a. Two lines, no overlap with the metadata 15 owns.
State: worked around (a); 15 should keep the `className` when it edits the file.
