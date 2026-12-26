---
name: release-notes
description: Release notes patterns and conventions for the team.
---

# Release Notes

**Important:** release notes are read by customers.

## Steps

1. Load `changelog-patterns` for the entry format
2. Collect the merged PRs since the last tag:

```
gh pr list --state merged --search "merged:>2026-11-01"
```

3. Write one line per user-facing change
4. Load `commit-all` to commit the notes

#### Tone

* Plain words
* No internal ticket ids
