#!/usr/bin/env bash
# Step C of review-base MACHINERY.md, GitHub mode: resolve each finding's line from its
# code_pattern, validate and deduplicate, drop what existing PR discussions already cover,
# add each inline finding's link, and build ONE pending-review payload. Posts nothing.
#
# Usage:
#   bash prepare-pending-review.sh <REVIEW_ENV>
#
# Reads ASSETS_DIR, DIFFS_DIR, FINDINGS_FILE, REPO, PR_NUMBER, and HEAD_SHA from the env file
# Step B wrote. Rewrites $FINDINGS_FILE in place and writes $ASSETS_DIR/review_payload.json.

set -euo pipefail

if [[ $# -lt 1 || ! -f "$1" ]]; then
  echo "Usage: $(basename "$0") <REVIEW_ENV>" >&2
  exit 64
fi

# Source and export the paths file so the Python steps can read it
set -a
# shellcheck source=/dev/null
. "$1"
set +a

# Calculate line numbers from code patterns using Python
python3 << 'PYTHON_EOF'
import json
import re
import os

assets_dir = os.environ.get('ASSETS_DIR', '')
diffs_dir = os.path.join(assets_dir, 'diffs')
findings_file = os.path.join(assets_dir, 'findings.json')

def find_line_in_diff(diff_content, pattern):
    """Find the new file line number for a code pattern in a diff.
    ONLY matches on + lines (added/modified). Never matches context lines.
    Uses exact match first, then falls back to fuzzy matching."""
    if not pattern or not pattern.strip():
        return None

    pattern_clean = pattern.strip()
    pattern_normalized = ' '.join(pattern_clean.split())

    def scan_diff(match_fn):
        current_new_line = 0
        for line in diff_content.split('\n'):
            if line.startswith('@@'):
                m = re.search(r'\+(\d+)', line)
                if m:
                    current_new_line = int(m.group(1))
                continue
            if line.startswith('-') and not line.startswith('---'):
                continue
            # Only match on + lines (changed lines), never on context lines
            if line.startswith('+') and not line.startswith('+++'):
                line_content = line[1:]
                if match_fn(line_content):
                    return current_new_line
            # Track line numbers for both + and context lines
            if line.startswith('+') or line.startswith(' ') or (not line.startswith('-') and not line.startswith('\\') and not line.startswith('@@')):
                current_new_line += 1
        return None

    # Pass 1: Exact match on + lines only
    result = scan_diff(lambda lc: pattern_clean in lc)
    if result is not None:
        return result

    # Pass 2: Whitespace-normalized match on + lines only
    result = scan_diff(lambda lc: pattern_normalized in ' '.join(lc.split()))
    if result is not None:
        return result

    # Pass 3: Stripped syntax match for longer patterns on + lines only
    if len(pattern_clean) >= 15:
        pattern_core = pattern_clean.strip('(){};,').strip()
        if pattern_core:
            result = scan_diff(lambda lc: pattern_core in lc)
            if result is not None:
                return result

    return None

def find_first_plus_line(diff_content):
    """Find the line number of the first + line in a diff.
    Used as fallback when a specific code_pattern can't be found."""
    current_new_line = 0
    for line in diff_content.split('\n'):
        if line.startswith('@@'):
            m = re.search(r'\+(\d+)', line)
            if m:
                current_new_line = int(m.group(1))
            continue
        if line.startswith('-') and not line.startswith('---'):
            continue
        if line.startswith('+') and not line.startswith('+++'):
            return current_new_line
        if line.startswith('+') or line.startswith(' ') or (not line.startswith('-') and not line.startswith('\\') and not line.startswith('@@')):
            current_new_line += 1
    return None

try:
    with open(findings_file, 'r') as f:
        findings = json.load(f)
except (FileNotFoundError, json.JSONDecodeError):
    findings = []

updated_findings = []
for finding in findings:
    file_path = finding.get('file_path', '')
    code_pattern = finding.get('code_pattern', '')

    if not file_path:
        updated_findings.append(finding)
        continue

    safe_filename = file_path.replace('/', '_') + '.diff'
    diff_file = os.path.join(diffs_dir, safe_filename)

    if not os.path.exists(diff_file):
        finding['line_number'] = None
        updated_findings.append(finding)
        continue

    with open(diff_file, 'r') as f:
        diff_content = f.read()

    line_number = find_line_in_diff(diff_content, code_pattern)
    if line_number is None and code_pattern:
        # Pattern not on a + line - fallback to first changed line in file
        fallback_line = find_first_plus_line(diff_content)
        if fallback_line is not None:
            finding['line_number'] = fallback_line
            finding['comment'] = f"> **Note**: _Not directly related to this line, but regarding this file:_\n\n{finding.get('comment', '')}"
            finding['code_pattern'] = ''
        else:
            finding['line_number'] = None
    else:
        finding['line_number'] = line_number
    updated_findings.append(finding)

with open(findings_file, 'w') as f:
    json.dump(updated_findings, f, indent=2)

print(f"Processed {len(updated_findings)} findings")
PYTHON_EOF

# Validate findings: ensure inline code_patterns are on + lines only, then deduplicate by line
python3 << 'VALIDATE_DEDUP_EOF'
import json
import os
import re
from collections import defaultdict

assets_dir = os.environ.get('ASSETS_DIR', '')
diffs_dir = os.path.join(assets_dir, 'diffs')
findings_file = os.path.join(assets_dir, 'findings.json')

try:
    with open(findings_file, 'r') as f:
        findings = json.load(f)
except (FileNotFoundError, json.JSONDecodeError):
    findings = []

original_count = len(findings)

def code_is_on_plus_line(diff_content, pattern):
    """Check if code pattern appears on a + line (added/modified), not context."""
    if not pattern or not pattern.strip():
        return False
    pattern_clean = pattern.strip()
    for line in diff_content.split('\n'):
        if line.startswith('+') and not line.startswith('+++'):
            if pattern_clean in line[1:]:
                return True
    return False

def find_first_plus_line(diff_content):
    """Find the line number of the first + line in a diff."""
    current_new_line = 0
    for line in diff_content.split('\n'):
        if line.startswith('@@'):
            m = re.search(r'\+(\d+)', line)
            if m:
                current_new_line = int(m.group(1))
            continue
        if line.startswith('-') and not line.startswith('---'):
            continue
        if line.startswith('+') and not line.startswith('+++'):
            return current_new_line
        if line.startswith('+') or line.startswith(' ') or (not line.startswith('-') and not line.startswith('\\') and not line.startswith('@@')):
            current_new_line += 1
    return None

def make_file_note_disclaimer(original_comment):
    """Wrap a comment with a disclaimer that it is not tied to a specific line."""
    return f"> **Note**: _Not directly related to this line, but regarding this file:_\n\n{original_comment}"

# Step 1: Validate inline findings - convert unchanged-code findings to general
converted_count = 0
for finding in findings:
    file_path = finding.get('file_path', '')
    code_pattern = finding.get('code_pattern', '')
    finding_type = finding.get('type', 'inline')

    if finding_type == 'general' or not code_pattern:
        continue

    if not file_path:
        continue

    safe_filename = file_path.replace('/', '_') + '.diff'
    diff_file = os.path.join(diffs_dir, safe_filename)

    if not os.path.exists(diff_file):
        continue

    with open(diff_file, 'r') as f:
        diff_content = f.read()

    if not code_is_on_plus_line(diff_content, code_pattern):
        # Pattern not on a changed line - try to pin to first changed line in file
        first_plus = find_first_plus_line(diff_content)
        if first_plus is not None:
            finding['line_number'] = first_plus
            finding['code_pattern'] = ''
            if not finding.get('comment', '').startswith('> **Note**'):
                finding['comment'] = make_file_note_disclaimer(finding.get('comment', ''))
        else:
            # File has no + lines (pure deletion) - fall back to general
            finding['type'] = 'general'
            finding['code_pattern'] = ''
            finding['line_number'] = None
        converted_count += 1

if converted_count > 0:
    print(f"Converted {converted_count} findings to general (code on unchanged lines)")

# Step 1b: Promote general findings to inline when they reference a file with changes
promoted_count = 0
for finding in findings:
    finding_type = finding.get('type', 'inline')
    file_path = finding.get('file_path', '')

    if finding_type != 'general' or not file_path:
        continue

    safe_filename = file_path.replace('/', '_') + '.diff'
    diff_file = os.path.join(diffs_dir, safe_filename)

    if not os.path.exists(diff_file):
        continue

    with open(diff_file, 'r') as f:
        diff_content = f.read()

    first_plus = find_first_plus_line(diff_content)
    if first_plus is None:
        continue  # Pure deletion - stays general

    finding['type'] = 'inline'
    finding['line_number'] = first_plus
    finding['code_pattern'] = ''
    finding['comment'] = make_file_note_disclaimer(finding.get('comment', ''))
    promoted_count += 1

if promoted_count > 0:
    print(f"Promoted {promoted_count} general findings to inline (file has changes in PR)")

# Step 2: Deduplicate by file_path + line_number (merge same-line findings)
grouped = defaultdict(list)
for finding in findings:
    file_path = finding.get('file_path', '')
    line_number = finding.get('line_number')

    if not line_number or line_number == 'null' or line_number is None:
        key = f"general:{id(finding)}"
    else:
        key = f"{file_path}:{line_number}"

    grouped[key].append(finding)

deduplicated = []
for key, group in grouped.items():
    if len(group) == 1:
        deduplicated.append(group[0])
    else:
        base = group[0].copy()
        unique_comments = []
        for f in group:
            c = f.get('comment', '')
            if c and c not in unique_comments:
                unique_comments.append(c)
        base['comment'] = '\n\n---\n\n'.join(unique_comments)
        deduplicated.append(base)

with open(findings_file, 'w') as f:
    json.dump(deduplicated, f, indent=2)

print(f"Deduplicated: {original_count} -> {len(deduplicated)} findings")
VALIDATE_DEDUP_EOF

# Deduplicate findings against existing PR discussions
python3 << 'EXISTING_DEDUP_EOF'
import json
import os
import re

assets_dir = os.environ.get('ASSETS_DIR', '')
findings_file = os.path.join(assets_dir, 'findings.json')
existing_index_file = os.path.join(assets_dir, 'existing_comments_index.json')

try:
    with open(findings_file, 'r') as f:
        findings = json.load(f)
except (FileNotFoundError, json.JSONDecodeError):
    findings = []

try:
    with open(existing_index_file, 'r') as f:
        existing_comments = json.load(f)
except (FileNotFoundError, json.JSONDecodeError):
    existing_comments = []

if not existing_comments:
    print("No existing discussions to deduplicate against")
else:
    original_count = len(findings)

    def normalize(text):
        """Normalize text for fuzzy comparison."""
        return re.sub(r'\s+', ' ', text.lower().strip())

    def finding_overlaps_existing(finding, existing):
        """Check if a finding overlaps with an existing comment."""
        f_comment = normalize(finding.get('comment', ''))
        f_file = finding.get('file_path', '')

        for ec in existing:
            ec_body = normalize(ec.get('body', ''))
            ec_file = ec.get('file_path', '')

            # Same file + similar content (30%+ word overlap)
            if f_file and ec_file and f_file == ec_file:
                f_words = set(f_comment.split())
                ec_words = set(ec_body.split())
                if f_words and ec_words:
                    overlap = len(f_words & ec_words) / min(len(f_words), len(ec_words))
                    if overlap > 0.3:
                        return True

            # Check for keyword overlap even across files
            # Extract key technical terms (3+ char words)
            f_terms = {w for w in f_comment.split() if len(w) > 3}
            ec_terms = {w for w in ec_body.split() if len(w) > 3}
            if f_terms and ec_terms:
                overlap = len(f_terms & ec_terms) / min(len(f_terms), len(ec_terms))
                if overlap > 0.5:
                    return True

        return False

    filtered = []
    skipped = 0
    for finding in findings:
        if finding_overlaps_existing(finding, existing_comments):
            skipped += 1
        else:
            filtered.append(finding)

    with open(findings_file, 'w') as f:
        json.dump(filtered, f, indent=2)

    print(f"Existing discussion dedup: {original_count} -> {len(filtered)} findings ({skipped} skipped as already discussed)")
EXISTING_DEDUP_EOF

# Give each inline finding a link that opens its line in the PR's Files tab,
# so the report also works for pasting comments by hand
python3 << 'LINK_EOF'
import hashlib
import json
import os

findings_file = os.path.join(os.environ.get('ASSETS_DIR', ''), 'findings.json')
base_url = f"https://github.com/{os.environ['REPO']}/pull/{os.environ['PR_NUMBER']}/files#diff-"

with open(findings_file) as f:
    findings = json.load(f)

for finding in findings:
    line_number = finding.get('line_number')
    if finding.get('type') == 'inline' and line_number:
        path_hash = hashlib.sha256(finding['file_path'].encode()).hexdigest()
        finding['link'] = f"{base_url}{path_hash}R{line_number}"

with open(findings_file, 'w') as f:
    json.dump(findings, f, indent=2)
LINK_EOF

FINDINGS_COUNT=$(jq 'length' "$FINDINGS_FILE")

# Build ONE pending review payload: every inline comment plus a consolidated
# body. It is posted without an `event`, so it lands as a pending (draft)
# review the user submits from the UI.
REVIEW_PAYLOAD="$ASSETS_DIR/review_payload.json"
FAILED_INLINES_FILE="$ASSETS_DIR/failed_inlines.txt"
: > "$FAILED_INLINES_FILE"

if [[ "$FINDINGS_COUNT" -gt 0 ]]; then
  # A prefix can also leak into the comment text itself (the Voice Pass rewrites it), so strip it there too
  STRIP_PREFIX='def strip_prefix: sub("^\\s*\\[(Blocker|Nice to have|Suggestion|Need to check|Question)\\]\\s*"; "");'

  # Step 1: Build the inline comments array. Drop findings whose file has no
  # diff - GitHub rejects comments on lines outside the PR diff. The body is
  # the comment alone: the prefix is for the report, never posted.
  INLINE_COMMENTS="[]"
  while read -r finding; do
    [[ -z "$finding" ]] && continue
    prefix=$(echo "$finding" | jq -r '.prefix // "[Suggestion]"')
    comment=$(echo "$finding" | jq -r "$STRIP_PREFIX"' .comment // "" | strip_prefix')
    file_path=$(echo "$finding" | jq -r '.file_path // ""')
    line_number=$(echo "$finding" | jq -r '.line_number // ""')

    safe_filename=$(echo "$file_path" | tr '/' '_')
    if [[ ! -f "$DIFFS_DIR/${safe_filename}.diff" ]]; then
      echo "- \`$file_path\`: $comment" >> "$FAILED_INLINES_FILE"
      echo "  Skipped (not in diff): $prefix ($file_path)"
      continue
    fi

    INLINE_COMMENTS=$(echo "$INLINE_COMMENTS" | jq \
      --arg path "$file_path" \
      --argjson line "$line_number" \
      --arg body "$comment" \
      '. + [{path: $path, line: $line, side: "RIGHT", body: $body}]')
    echo "  Queued inline: $prefix ($file_path:$line_number)"
  done < <(jq -c '.[] | select(.line_number != null and .line_number != "null" and (.line_number | tostring) != "")' "$FINDINGS_FILE")

  # Step 2: Collect general findings + any dropped inlines into the review body.
  # Prefixes stay in the report only; GitHub gets the comment text alone.
  # Continuation lines are indented, so a comment's own list and paragraphs stay under its bullet.
  GENERAL_NOTES=$(jq -r "$STRIP_PREFIX"' [.[] | select(.line_number == null or .line_number == "null" or (.line_number | tostring) == "") | "- \(.comment // "" | strip_prefix | gsub("\n(?=.)"; "\n  "))"] | join("\n")' "$FINDINGS_FILE")

  FAILED_NOTES=""
  if [[ -s "$FAILED_INLINES_FILE" ]]; then
    FAILED_NOTES=$(cat "$FAILED_INLINES_FILE")
  fi

  ALL_GENERAL=""
  if [[ -n "$GENERAL_NOTES" ]] && [[ -n "$FAILED_NOTES" ]]; then
    ALL_GENERAL="$GENERAL_NOTES
$FAILED_NOTES"
  elif [[ -n "$GENERAL_NOTES" ]]; then
    ALL_GENERAL="$GENERAL_NOTES"
  elif [[ -n "$FAILED_NOTES" ]]; then
    ALL_GENERAL="$FAILED_NOTES"
  fi

  REVIEW_BODY=""
  if [[ -n "$ALL_GENERAL" ]]; then
    TOTAL_POINTS=$(echo "$ALL_GENERAL" | grep -c "^- " || true)
    if [[ "$TOTAL_POINTS" -eq 1 ]]; then
      SINGLE_LINE=$(echo "$ALL_GENERAL" | sed -e '1s/^- //' -e '2,$s/^  //')
      REVIEW_BODY="Thanks, one comment:

$SINGLE_LINE"
    else
      REVIEW_BODY="Thanks, a few comments:

$ALL_GENERAL"
    fi
  fi

  INLINE_COUNT=$(echo "$INLINE_COMMENTS" | jq 'length')

  if [[ "$INLINE_COUNT" -gt 0 ]] || [[ -n "$REVIEW_BODY" ]]; then
    jq -n \
      --arg commit_id "$HEAD_SHA" \
      --arg body "$REVIEW_BODY" \
      --argjson comments "$INLINE_COMMENTS" \
      '{commit_id: $commit_id, body: $body, comments: $comments}' > "$REVIEW_PAYLOAD"
    # The checker compares this hash, so a payload edited by hand after this point shows
    shasum -a 256 "$REVIEW_PAYLOAD" | cut -d' ' -f1 > "$ASSETS_DIR/review_payload.sha256"

    echo ""
    echo "Review payload ready: $REVIEW_PAYLOAD ($INLINE_COUNT inline comment(s))"
  else
    echo "No postable findings."
  fi

  rm -f "$FAILED_INLINES_FILE"
fi
