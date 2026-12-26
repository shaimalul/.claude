---
name: pr-description
description: Generate a concise PR description from the commits a branch adds on top of its parent. Use when the user wants a PR body, or when another skill (create-pr) needs one.
---

# PR Description Generator

Generate a short PR description from the commits this branch adds on top of its parent.

Enforced by [scripts/collect-changes.sh](scripts/collect-changes.sh) (the parent branch and the range) and [scripts/check-pr-body.js](scripts/check-pr-body.js): the sections and their order (`pr/sections`), no empty section, empty bullet, template text, or diff stats (`pr/empty-section`, `pr/empty-bullet`, `pr/placeholder`, `pr/stats`), a command or "not run" under Testing (`pr/testing-evidence`), and every `text-writer-base` check.

## Steps

1. Run `bash ~/.claude/skills/pr-description/scripts/collect-changes.sh [base]` in the repo. Leave out `base` to detect the parent branch: a branch stacked on another reports that branch, not main. It stops on a detached HEAD, no base, or no commits of its own: report that and stop. Done when it prints `Base branch:`, the commits, and the diff
2. Tell the user the base branch so they can correct it. A corrected base is a new run with that base
3. Write the body in the format of the Example, from that range only. Add `## Breaking changes / Migration` after Testing only when consumers must act
4. Pipe the body into `node ~/.claude/skills/pr-description/scripts/check-pr-body.js -` and rewrite every hit. Done when it exits 0

## What Goes In

- Each point short, with only the details a reviewer needs. No routine file details
- Testing: only the commands you ran, with their real results. A test that did not run is named as not run
- `I fixed ...` only when the author's view adds something

## Example

```markdown
## What
- Added a shared `ErrorBoundary` and fallback to `ui-components`.

## Why
Micro-frontends should recover from render failures instead of showing a blank screen.

## How
Kept the fallback outside the failing app tree.

## Testing
`npm test -- ui-components`: passed.
```
