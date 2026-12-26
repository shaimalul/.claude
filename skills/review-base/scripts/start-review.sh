#!/usr/bin/env bash
# Steps A and B of review-base MACHINERY.md in one call: detects the mode from the
# arguments, makes this run's assets folder and env file, then gets the changes
# (local-changes.sh, or fetch-pr.sh for a PR URL).
#
# Usage:
#   bash start-review.sh [github-pr-url] [context ...]
#
# Prints REVIEW_ENV=<path> first: every later shell call sources it.
# Exit: 0 ready, 1 STOP (fixed point does not resolve, or no changes),
#       3 gh could not read the PR (follow its fallback), 64 usage error.

set -euo pipefail

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=review-env.sh
. "$SCRIPTS/review-env.sh"

ASSETS_ROOT="${REVIEW_ASSETS_ROOT:-$HOME/.claude/review-assets}"
PR_URL_PATTERN='^https://github\.com/([^/]+)/([^/]+)/pull/([0-9]+)'

# A second run in the same second gets its own folder, never a shared one
make_assets_dir() {
  local base dir n=1
  base="$ASSETS_ROOT/$1_$(date +%Y%m%d_%H%M%S)"
  mkdir -p "$ASSETS_ROOT"
  dir="$base"
  while ! mkdir "$dir" 2>/dev/null; do
    n=$((n + 1))
    dir="${base}_$n"
  done
  echo "$dir"
}

# Two sessions reviewing one PR race on its single pending review, so say so before any agent runs
warn_parallel_review() {
  local number="$1" repo="$2" own="$3" dir other
  while IFS= read -r dir; do
    [[ "$dir" == "$own" || ! -f "$dir/review.env" ]] && continue
    other="$( . "$dir/review.env" 2>/dev/null; printf '%s' "${REPO:-}" )"
    [[ "$other" == "$repo" ]] && echo "WARNING: another review of $repo#$number started in the last 2 hours ($dir). Check that no other session is posting a pending review to this PR."
  done < <(find "$ASSETS_ROOT" -mindepth 1 -maxdepth 1 -type d -name "pr_${number}_*" -mmin -120 2>/dev/null | sort)
  return 0
}

start_github() {
  local url="$1" context="$2" owner="${BASH_REMATCH[1]}" name="${BASH_REMATCH[2]}" number="${BASH_REMATCH[3]}"
  local assets env
  assets="$(make_assets_dir "pr_$number")"
  env="$assets/review.env"
  mkdir -p "$assets/diffs" "$assets/files"
  env_set "$env" MODE github
  env_set "$env" CONTEXT "$context"
  env_set "$env" ASSETS_DIR "$assets"
  env_set "$env" DIFFS_DIR "$assets/diffs"
  env_set "$env" FILES_DIR "$assets/files"
  env_set "$env" REPO "$owner/$name"
  env_set "$env" OWNER "$owner"
  env_set "$env" NAME "$name"
  env_set "$env" PR_NUMBER "$number"
  env_set "$env" PR_URL "$url"
  env_set "$env" PATHS_FILE "$env"
  env_set "$env" REVIEW_PAYLOAD "$assets/review_payload.json"
  echo "REVIEW_ENV=$env"
  echo "Mode: GitHub PR Review"
  echo "Owner: $owner | Repo: $name | PR: #$number"
  warn_parallel_review "$number" "$owner/$name" "$assets"
  bash "$SCRIPTS/fetch-pr.sh" "$env"
}

start_local() {
  local context="$1" fixed_point="" branch assets env
  if [[ "$context" =~ (^|[[:space:]])fixed-point=([^[:space:]]+) ]]; then
    fixed_point="${BASH_REMATCH[2]}"
  fi
  branch="$(git branch --show-current)"
  assets="$(make_assets_dir "branch_${branch//\//_}")"
  env="$assets/review.env"
  env_set "$env" MODE local
  env_set "$env" CONTEXT "$context"
  env_set "$env" ASSETS_DIR "$assets"
  env_set "$env" FINDINGS_FILE "$assets/findings.json"
  env_set "$env" FIXED_POINT "$fixed_point"
  env_set "$env" BRANCH "$branch"
  echo "REVIEW_ENV=$env"
  echo "Mode: Local Branch Review"
  bash "$SCRIPTS/local-changes.sh" "$env"
}

main() {
  local first="${1:-}"
  if [[ "$first" =~ $PR_URL_PATTERN ]]; then
    shift
    start_github "$first" "$*"
  else
    start_local "$*"
  fi
  [[ -n "$*" ]] && echo "Review Context: $*"
  return 0
}

main "$@"
