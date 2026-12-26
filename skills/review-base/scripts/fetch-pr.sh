#!/usr/bin/env bash
# Steps B2 and B4 of review-base MACHINERY.md for MODE=github: fetches the PR's metadata,
# files, diff, comments, review threads, and commits with gh, runs prepare-pr.sh on them
# (B3 and B5), then fetches every changed file at the PR head.
#
# Usage:
#   bash fetch-pr.sh <REVIEW_ENV>
#
# Exit: 0 ready, 3 gh could not read the PR: write the raw files by the B2 fallback,
#       then run prepare-pr.sh yourself.

set -euo pipefail

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=review-env.sh
. "$SCRIPTS/review-env.sh"
ENV_FILE="${1:-}"
load_env "$ENV_FILE"

fallback() {
  echo "gh could not read $REPO#$PR_NUMBER ($1)." >&2
  echo "Fallback: write the raw files by "Fallback: gh Cannot Read the PR" in MACHINERY.md into $ASSETS_DIR, then run:" >&2
  echo "  bash $SCRIPTS/prepare-pr.sh $ENV_FILE" >&2
  exit 3
}

# B2: the raw files every later step reads
gh api "repos/$REPO/pulls/$PR_NUMBER" > "$ASSETS_DIR/pr_get.json" || fallback "pull request"
gh api --paginate "repos/$REPO/pulls/$PR_NUMBER/files" | jq -s 'add' > "$ASSETS_DIR/pr_files.json" || fallback "files"
gh pr diff "$PR_NUMBER" --repo "$REPO" > "$ASSETS_DIR/pr.diff" || fallback "diff"
gh api --paginate "repos/$REPO/issues/$PR_NUMBER/comments" | jq -s 'add' > "$ASSETS_DIR/issue_comments.json" || fallback "comments"
gh api graphql --paginate \
  -F owner="$OWNER" -F name="$NAME" -F number="$PR_NUMBER" \
  -f query='
query($owner:String!, $name:String!, $number:Int!, $endCursor:String) {
  repository(owner:$owner, name:$name) {
    pullRequest(number:$number) {
      reviewThreads(first:100, after:$endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id isResolved isOutdated
          comments(first:100) {
            nodes { author { login } body path line originalLine createdAt url }
          }
        }
      }
    }
  }
}' --jq '.data.repository.pullRequest.reviewThreads.nodes[]
  | {id, is_resolved: .isResolved, is_outdated: .isOutdated,
     comments: [.comments.nodes[] | {author: .author.login, body, path, line,
       original_line: .originalLine, created_at: .createdAt, html_url: .url}]}' \
  | jq -s '.' > "$ASSETS_DIR/review_threads.json" || fallback "review threads"
# The commit list, for the Spec axis (issue refs in commit messages)
gh api "repos/$REPO/pulls/$PR_NUMBER/commits" --paginate \
  --jq '.[] | "\(.sha[0:7]) \(.commit.message | split("\n")[0])"' > "$ASSETS_DIR/pr_commits.txt" || fallback "commits"

# B3 and B5
bash "$SCRIPTS/prepare-pr.sh" "$ENV_FILE" || exit $?
load_env "$ENV_FILE"

# B4: every changed file at the PR head; a path GitHub cannot return is skipped
jq -r '.files[] | select(.status != "removed") | "\(.path)\t\(.path | gsub("/"; "_")).content"' "$ASSETS_DIR/pr_data.json" |
  while IFS=$'\t' read -r filepath name; do
    gh api "repos/$REPO/contents/$filepath?ref=$HEAD_SHA" --header "Accept: application/vnd.github.raw" > "$FILES_DIR/$name" || rm -f "$FILES_DIR/$name"
  done

echo ""
echo "Assets dir: $ASSETS_DIR"
exit 0
