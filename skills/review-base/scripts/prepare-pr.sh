#!/usr/bin/env bash
# Steps B3 and B5 of review-base MACHINERY.md: from the raw files B2 wrote (pr_get.json,
# pr_files.json, pr.diff, review_threads.json, issue_comments.json), builds pr_data.json,
# one diff per changed path, the PR description, the changed-file list, and the index of
# existing PR discussions. Reads only files, so the B2 fallback ends by running it too.
#
# Usage:
#   bash prepare-pr.sh <REVIEW_ENV>

set -euo pipefail

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=review-env.sh
. "$SCRIPTS/review-env.sh"
ENV_FILE="${1:-}"
load_env "$ENV_FILE"

# B3: pr_data.json keeps the PR metadata plus a files[].path list for later phases
jq --slurpfile files "$ASSETS_DIR/pr_files.json" \
  '. + {files: [$files[0][] | {path: .filename, status}]}' \
  "$ASSETS_DIR/pr_get.json" > "$ASSETS_DIR/pr_data.json"
PR_JSON="$ASSETS_DIR/pr_data.json"

echo ""
echo "=== Pull Request Summary ==="
echo "Title: $(jq -r '.title' "$PR_JSON")"
echo "Author: $(jq -r '.user.login' "$PR_JSON")"
echo "State: $(jq -r '.state' "$PR_JSON")"
echo "Source: $(jq -r '.head.ref' "$PR_JSON") -> Target: $(jq -r '.base.ref' "$PR_JSON")"

# Split the unified PR diff into one file per changed path
python3 - "$ASSETS_DIR" << 'SPLIT_DIFF_EOF'
import os, re, sys

assets_dir = sys.argv[1]
diffs_dir = os.path.join(assets_dir, 'diffs')
os.makedirs(diffs_dir, exist_ok=True)

with open(os.path.join(assets_dir, 'pr.diff')) as f:
    content = f.read()

current_path, buf = None, []

def flush():
    if current_path and buf:
        safe = current_path.replace('/', '_')
        with open(os.path.join(diffs_dir, safe + '.diff'), 'w') as out:
            out.write('\n'.join(buf))

for line in content.split('\n'):
    m = re.match(r'^diff --git a/(.+?) b/(.+)$', line)
    if m:
        flush()
        current_path, buf = m.group(2), []
        continue
    if current_path is not None:
        buf.append(line)
flush()
SPLIT_DIFF_EOF

DESCRIPTION_FILE="$ASSETS_DIR/pr_description.txt"
jq -r '.body // ""' "$PR_JSON" > "$DESCRIPTION_FILE"
FINDINGS_FILE="$ASSETS_DIR/findings.json"
echo "[]" > "$FINDINGS_FILE"
CHANGED_FILES_FILE="$ASSETS_DIR/changed_files.txt"
jq -r '.files[].path' "$PR_JSON" > "$CHANGED_FILES_FILE"

# B5: one entry per comment. Review thread comments carry path/line and the
# thread's resolution, issue comments are PR-level only
jq -s '
  [.[0][] | (.is_resolved or .is_outdated) as $done | .comments[]
    | {user: {login: .author}, body, path, line, original_line, resolved: $done}]
  + [.[1][] | {user: {login: (.user.login // "Unknown")}, body, resolved: false}]
' "$ASSETS_DIR/review_threads.json" "$ASSETS_DIR/issue_comments.json" > "$ASSETS_DIR/existing_discussions.json"

# A summary for agent prompts, and an index for deduplication in Step C
python3 - "$ASSETS_DIR" << 'DISCUSSIONS_EOF'
import json, os, sys

assets_dir = sys.argv[1]
try:
    with open(os.path.join(assets_dir, 'existing_discussions.json')) as f:
        discussions = json.load(f)
except (FileNotFoundError, json.JSONDecodeError):
    discussions = []

comments = []
for note in discussions:
    body = (note.get('body') or '').strip()
    if not body:
        continue
    comments.append({
        'author': note.get('user', {}).get('login', 'Unknown'),
        'body': body[:500],
        'file_path': note.get('path', '') or '',
        'line': note.get('line') or note.get('original_line') or '',
        # A resolved or outdated thread needs no further attention.
        'resolved': bool(note.get('resolved')),
    })

with open(os.path.join(assets_dir, 'existing_discussions_summary.txt'), 'w') as f:
    if not comments:
        f.write("No existing discussions on this PR.\n")
    else:
        f.write(f"Existing PR discussions ({len(comments)} comments):\n\n")
        for c in comments:
            status = "[RESOLVED]" if c['resolved'] else "[OPEN]"
            location = f" ({c['file_path']}:{c['line']})" if c['file_path'] else ""
            f.write(f"{status} @{c['author']}{location}:\n{c['body']}\n\n")

with open(os.path.join(assets_dir, 'existing_comments_index.json'), 'w') as f:
    json.dump(comments, f, indent=2)

open_count = sum(1 for c in comments if not c['resolved'])
print(f"Found {len(comments)} existing comments ({open_count} open, {len(comments) - open_count} resolved)")
DISCUSSIONS_EOF

env_set "$ENV_FILE" BASE_SHA "$(jq -r '.base.sha' "$PR_JSON")"
env_set "$ENV_FILE" HEAD_SHA "$(jq -r '.head.sha' "$PR_JSON")"
env_set "$ENV_FILE" DESCRIPTION_FILE "$DESCRIPTION_FILE"
env_set "$ENV_FILE" FINDINGS_FILE "$FINDINGS_FILE"
env_set "$ENV_FILE" CHANGED_FILES_FILE "$CHANGED_FILES_FILE"
env_set "$ENV_FILE" COMMITS_FILE "$ASSETS_DIR/pr_commits.txt"
env_set "$ENV_FILE" DISCUSSIONS_SUMMARY "$ASSETS_DIR/existing_discussions_summary.txt"
env_set "$ENV_FILE" EXISTING_COMMENTS_INDEX "$ASSETS_DIR/existing_comments_index.json"
exit 0
