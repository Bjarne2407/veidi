#!/usr/bin/env bash
# Classifies changed paths read from stdin (one per line) as docs, content or full.
# Shared by the local gate, the merge script and the hosted workflow; reads no git state.
# Usage: git diff --name-only ... | change-class.sh   (prints one word)
set -euo pipefail

any=0
all_docs=1
all_content=1
while IFS= read -r line || [ -n "$line" ]; do
  [ -n "$line" ] || continue
  any=1
  case "$line" in
    docs/* | *.md) ;;
    *) all_docs=0 ;;
  esac
  case "$line" in
    docs/* | *.md | content/* | public/audio/* | src/generated/*) ;;
    *) all_content=0 ;;
  esac
done

if [ "$any" = 1 ] && [ "$all_docs" = 1 ]; then
  echo docs
elif [ "$any" = 1 ] && [ "$all_content" = 1 ]; then
  echo content
else
  echo full
fi
