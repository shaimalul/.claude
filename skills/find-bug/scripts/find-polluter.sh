#!/usr/bin/env bash
# Find the test file that pollutes another: the target passes alone but fails in the full suite.
# Runs each candidate, then the target, in ONE runner call, so state a candidate leaves behind
# reaches the target. Stops at the first pair that goes red.
#
# Usage:
#   bash find-polluter.sh <target-test-file> "<runner command>" [candidate ...]
#
# The runner must run the files it is given serially, in one process, in the order given:
#   vitest: "npx vitest run --no-file-parallelism --no-isolate --sequence.shuffle=false"
#   jest:   "npx jest --runInBand"
# With no candidates, every tracked *.test.* and *.spec.* file is a candidate.
#
# Exit: 0 polluter found (printed as POLLUTER: <file>), 1 none found,
#       2 the target fails on its own (not pollution: debug it alone), 64 usage error.

set -euo pipefail

run_files() {
  local runner="$1"
  shift
  bash -c "$runner \"\$@\"" find-polluter "$@" >/dev/null 2>&1
}

list_candidates() {
  git ls-files '*.test.*' '*.spec.*'
}

main() {
  if [[ $# -lt 2 ]]; then
    echo "Usage: $(basename "$0") <target-test-file> \"<runner command>\" [candidate ...]" >&2
    exit 64
  fi

  local target="$1" runner="$2"
  shift 2
  local candidates=("$@")
  if [[ ${#candidates[@]} -eq 0 ]]; then
    local file
    while IFS= read -r file; do candidates+=("$file"); done < <(list_candidates)
  fi

  if ! run_files "$runner" "$target"; then
    echo "$target fails on its own, so this is not pollution. Debug it alone." >&2
    exit 2
  fi

  local candidate checked=0
  for candidate in ${candidates[@]+"${candidates[@]}"}; do
    [[ "$candidate" == "$target" ]] && continue
    checked=$((checked + 1))
    echo "[$checked] $candidate + $target" >&2
    if ! run_files "$runner" "$candidate" "$target"; then
      echo "POLLUTER: $candidate"
      exit 0
    fi
  done

  echo "No single file breaks $target ($checked checked). Try pairs in suite order, or shared global setup." >&2
  exit 1
}

main "$@"
