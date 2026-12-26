#!/usr/bin/env bash
# Phase 6 cleanup check: no tagged debug log is left in a file this work changed or added.
# Usage: debug-leftovers.sh [tag]     tag defaults to "[DEBUG-" (every tag); pass "[DEBUG-a4f2]" for one
# Prints file:line:text per leftover. Exit 0 clean, 1 leftovers found.
set -euo pipefail

tag=${1:-[DEBUG-}
found=0
while IFS= read -r -d '' file; do
  [[ -f "$file" ]] || continue
  if grep -nF -- "$tag" "$file" | sed "s|^|$file:|"; then found=1; fi
done < <({ git diff HEAD --name-only -z; git ls-files --others --exclude-standard -z; })

exit "$found"
