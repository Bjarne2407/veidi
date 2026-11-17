#!/usr/bin/env bash
# Classifies changed paths read from stdin (one per line) as docs or full.
# Shared by the local gate and the merge script; reads no git state.
# Usage: git diff --name-only ... | change-class.sh   (prints one word)
set -euo pipefail

any=0
all_docs=1
while IFS= read -r line || [ -n "$line" ]; do
  [ -n "$line" ] || continue
  any=1
  case "$line" in
    docs/* | *.md) ;;
    *) all_docs=0 ;;
  esac
done

if [ "$any" = 1 ] && [ "$all_docs" = 1 ]; then
  echo docs
else
  echo full
fi
