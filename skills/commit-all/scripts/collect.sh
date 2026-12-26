#!/usr/bin/env bash
# Everything commit-all groups from, in one call: the branch and whether it is protected
# (git-workflow Branch Safety), the staged files, the status, the diff of tracked files
# against HEAD, and every untracked file with its content (git diff never shows those).
# Usage: collect.sh        Run in the repo.
set -euo pipefail

branch=$(git branch --show-current)
case "$branch" in
  main | master | develop | release/*) protected=yes ;;
  *) protected=no ;;
esac

echo "branch=$branch"
echo "protected=$protected"
echo "## staged"
git diff --cached --name-status
echo "## status"
git status --porcelain
echo "## untracked"
git ls-files --others --exclude-standard
echo "## diff"
# A repo with no commit yet has no HEAD, so its files are compared with the empty tree
base=$(git rev-parse --verify --quiet HEAD || git hash-object -t tree /dev/null)
git diff "$base" --stat
git diff "$base" --no-color
git ls-files --others --exclude-standard -z | while IFS= read -r -d '' file; do
  git diff --no-color --no-index -- /dev/null "$file" || true
done
