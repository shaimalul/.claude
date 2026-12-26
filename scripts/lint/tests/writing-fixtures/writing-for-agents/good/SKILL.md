---
name: release-notes
description: Write customer-facing release notes from the PRs merged since the last tag. Use when the user asks for release notes, a changelog entry, or what shipped in a version.
---

# Release Notes

Customers read these notes, so every line is about what they can now do.

## Steps

1. Collect the merged PRs since the last tag. Done when you have the list:

```bash
gh pr list --state merged --search "merged:>2026-11-01"
```

2. Write one line per user-facing change, in plain words, without internal ticket ids. Done when every user-facing PR has a line
3. Load `message-writer` for the announcement that links the notes
4. Tell the user to run `/commit-all` to commit the notes
