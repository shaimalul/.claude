#!/usr/bin/env bash
# The commit-all summary, read from git log after the chain ran: one row per commit since
# the start point, then exactly one closing line. A chain that stopped partway (a pre-commit
# hook, a conflict) landed only the commits before the stop.
# Usage: report.sh <start-sha> <planned-count>
set -euo pipefail

start=${1:?start sha}
planned=${2:?planned commit count}
landed=$(git rev-list --count "$start"..HEAD)

echo "| # | Hash | Message |"
echo "|---|------|---------|"
git log --reverse --format='%h%x09%s' "$start"..HEAD | awk -F '\t' '{ printf "| %d | %s | %s |\n", NR, $1, $2 }'
echo
if [[ "$landed" -eq 0 ]]; then
  echo "No commits created: the commit call was not approved or failed before the first commit."
elif [[ "$landed" -lt "$planned" ]]; then
  echo "Landed $landed of $planned commits; the rest are still staged or unstaged:"
  git status --porcelain
else
  echo "All changes committed successfully."
fi
