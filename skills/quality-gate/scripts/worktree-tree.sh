#!/usr/bin/env bash
# The working tree as a git tree object: tracked edits, deletions, and new untracked files
# that .gitignore does not cover. It writes through a temporary index, so the user's index,
# files, and refs stay as they are.
#
# Usage: bash worktree-tree.sh
# Prints the tree sha, which any `git diff` takes as a side.

set -euo pipefail

root="$(git rev-parse --show-toplevel)"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
export GIT_INDEX_FILE="$scratch/index"

cd "$root"
if git rev-parse --verify --quiet HEAD >/dev/null; then
  git read-tree HEAD
fi
git add --all -- . >/dev/null
git write-tree
