#!/usr/bin/env bash
# The diff a viva examines, with the command that produced it on the first line.
# Usage: scope.sh [git range]
#   A range (main..HEAD, abc123, HEAD~3..) is diffed as given.
#   No range: the branch since it forked from its parent (pr-description's base detection),
#   plus uncommitted work and every untracked file. On a trunk or a branch with no commits of its own: uncommitted work only.
# Exit 1 when the scope is empty.
set -euo pipefail

COLLECT="$(dirname "$0")/../../pr-description/scripts/collect-changes.sh"

untracked() {
  git ls-files --others --exclude-standard -z | while IFS= read -r -d '' file; do
    git diff --no-color --no-index -- /dev/null "$file" || true
  done
}

if [[ $# -gt 0 ]]; then
  echo "scope: git diff $*"
  diff=$(git diff --no-color "$@")
else
  base=""
  case "$(git branch --show-current)" in
    main | master | develop) ;;
    *) base=$(bash "$COLLECT" 2>/dev/null | sed -n 's/^Base branch: //p' || true) ;;
  esac
  if [[ -n "$base" ]]; then
    fork=$(git merge-base HEAD "$base")
    echo "scope: git diff $fork (base $base) plus untracked files"
  else
    fork=HEAD
    echo "scope: git diff HEAD (a trunk, or no commits of its own) plus untracked files"
  fi
  diff=$(git diff --no-color "$fork"; untracked)
fi

if [[ -z "$diff" ]]; then
  echo "The scope is empty: nothing to examine." >&2
  exit 1
fi
printf '%s\n' "$diff"
