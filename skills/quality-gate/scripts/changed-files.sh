#!/usr/bin/env bash
# The files a build changed: everything that differs between the start point and the working
# tree now (worktree-tree.sh, so new untracked files count and files the start point already
# held do not), minus the paths that were already dirty at the start point.
#
# Usage: bash changed-files.sh <start point> [file listing the paths dirty at the start, one per line]
# Prints one path per line.

set -euo pipefail

start="${1:?usage: changed-files.sh <start point> [dirty paths file]}"
dirty="${2:-/dev/null}"
now="$(bash "$(dirname "${BASH_SOURCE[0]}")/worktree-tree.sh")"

git diff --name-only "$start" "$now" | sort -u | grep -vxF -f "$dirty" || true
