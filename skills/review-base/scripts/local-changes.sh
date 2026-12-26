#!/usr/bin/env bash
# The fixed point of review-base MACHINERY.md, then Step B for MODE=local: pins the sha the
# review diffs against, writes the whole diff (untracked files included) and the
# changed-file list into the assets folder, and saves their paths to the env file.
#
# Usage:
#   bash local-changes.sh <REVIEW_ENV>
#
# FIXED_POINT in the env file is the sha a caller passed (fixed-point=<sha>), else empty.
# Exit: 0 ready, 1 STOP (fixed point does not resolve, or no changes since it).

set -euo pipefail

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=review-env.sh
. "$SCRIPTS/review-env.sh"
ENV_FILE="${1:-}"
load_env "$ENV_FILE"

# 1. The fixed point: the sha a caller passed, else the merge-base with the base branch
FIXED_POINT="${FIXED_POINT:-}"
git fetch origin --quiet 2>/dev/null || true
BASE_BRANCH="$(git remote show origin 2>/dev/null | sed -n 's/.*HEAD branch: //p' || true)"
BASE_BRANCH="${BASE_BRANCH:-main}"
# A repo with no remote compares against the local base branch
BASE_REF="origin/$BASE_BRANCH"
git rev-parse --verify --quiet "$BASE_REF" >/dev/null || BASE_REF="$BASE_BRANCH"
FIXED_POINT="${FIXED_POINT:-$(git merge-base HEAD "$BASE_REF" 2>/dev/null || true)}"

# A repo with no commits yet compares against the empty tree: every file is new
HAS_COMMITS="$(git rev-parse --verify --quiet HEAD || true)"
[[ -n "$FIXED_POINT" || -n "$HAS_COMMITS" ]] || FIXED_POINT="$(git hash-object -t tree /dev/null)"

# 2. It must resolve
git rev-parse --verify "$FIXED_POINT" >/dev/null 2>&1 || {
  echo "STOP: fixed point does not resolve: $FIXED_POINT"
  exit 1
}

# 3. The fixed point against the working tree now: committed, uncommitted, and untracked work
# in one diff, and a snapshot fixed point (/implement-phase) keeps out the work it already held
NOW_TREE="$(bash "$SCRIPTS/../../quality-gate/scripts/worktree-tree.sh")"
DIFF_RANGE="$FIXED_POINT $NOW_TREE"
review_diff() { git diff "$FIXED_POINT" "$NOW_TREE" "$@"; }

# 4. An empty diff is a hard stop, not an empty review
if [[ -z "$(review_diff --name-only)" ]]; then
  echo "STOP: no changes since $FIXED_POINT"
  exit 1
fi

echo "Branch: $(git branch --show-current)"
echo "Base: $BASE_BRANCH"
echo "Range: $DIFF_RANGE"
COMMITS_FILE="$ASSETS_DIR/commits.txt"
: > "$COMMITS_FILE"
[[ -z "$HAS_COMMITS" ]] || git log "$FIXED_POINT"..HEAD --oneline | tee "$COMMITS_FILE"

CHANGED_FILES_FILE="$ASSETS_DIR/changed_files.txt"
review_diff --name-only | sort -u > "$CHANGED_FILES_FILE"
echo ""
echo "=== Changed Files ==="
cat "$CHANGED_FILES_FILE"
review_diff --stat

# The whole diff, untracked files included, in one file the agents read by path
DIFF_FILE="$ASSETS_DIR/diff.patch"
review_diff > "$DIFF_FILE"

env_set "$ENV_FILE" FIXED_POINT "$FIXED_POINT"
env_set "$ENV_FILE" BASE_BRANCH "$BASE_BRANCH"
env_set "$ENV_FILE" DIFF_RANGE "$DIFF_RANGE"
env_set "$ENV_FILE" DIFF_FILE "$DIFF_FILE"
env_set "$ENV_FILE" CHANGED_FILES_FILE "$CHANGED_FILES_FILE"
env_set "$ENV_FILE" COMMITS_FILE "$COMMITS_FILE"
echo "Assets dir: $ASSETS_DIR"
exit 0
