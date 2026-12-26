#!/usr/bin/env bash
# Prints the commits, stat and diff a branch adds on top of its parent branch.
# Usage: collect-changes.sh [base]   base: the branch the user named; detected when left out
set -euo pipefail

current=$(git branch --show-current)
if [[ -z "$current" ]]; then
  echo "Error: detached HEAD, check out a feature branch." >&2
  exit 1
fi

# The parent forks closest to HEAD: fewest commits between the fork point and HEAD.
# Siblings forked from the same point tie with the trunk, so a tie goes to main or master.
# Remote branches count too: a stale local main would pull teammates' commits into the range.
# origin/<name> is listed before the local <name>, so on a tie the fresher remote wins.
detect_base() {
  local best="" fewest="" candidate fork ahead trunk
  for candidate in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin refs/heads | grep -vx -e "$current" -e "origin/$current" -e origin/HEAD -e origin || true); do
    fork=$(git merge-base HEAD "$candidate" 2>/dev/null) || continue
    ahead=$(git rev-list --count "$fork"..HEAD)
    [[ "$ahead" -eq 0 ]] && continue
    trunk=false
    case "$candidate" in main | master | origin/main | origin/master) trunk=true ;; esac
    if [[ -z "$fewest" ]] || [[ "$ahead" -lt "$fewest" ]] || { [[ "$ahead" -eq "$fewest" ]] && $trunk; }; then
      fewest="$ahead"
      best="$candidate"
    fi
  done
  if [[ -z "$best" ]]; then
    for candidate in origin/main main master; do
      git rev-parse --verify --quiet "$candidate" >/dev/null && best="$candidate" && break
    done
  fi
  [[ -n "$best" ]] || { echo "Error: no base branch found. Pass one: collect-changes.sh <base>" >&2; exit 1; }
  echo "$best"
}

if [[ $# -gt 0 ]]; then base="$1"; else base=$(detect_base); fi
merge_base=$(git merge-base HEAD "$base")
if [[ "$(git rev-list --count "$merge_base"..HEAD)" -eq 0 ]]; then
  echo "Error: $current adds no commits on top of $base." >&2
  exit 1
fi

echo "Base branch: $base"
git log "$merge_base"..HEAD --no-merges --pretty=format:"%s"
echo
git diff "$merge_base"..HEAD --stat
git diff "$merge_base"..HEAD --no-color
