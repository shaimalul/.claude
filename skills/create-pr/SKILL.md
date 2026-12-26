---
name: create-pr
description: Build the draft PR title, body, and base branch, then open the draft PR with gh once the user confirms
disable-model-invocation: true
---

# Create PR

Open a draft PR for the current branch with `gh pr create --draft`, per the GitHub routing in `CLAUDE.md`. Never run `git push`: a branch missing from the remote is the user's to push.

Enforced by `pr-description`'s scripts (the base branch, the range, and the body format) and [scripts/pr-ready.js](scripts/pr-ready.js): the branch is on origin at HEAD (`pr/not-pushed`, `pr/stale-remote`) and the title is a Conventional Commits subject of at most 72 characters (`pr/title`, `pr/title-length`). It prints `owner`, `repo`, and `head` for the command.

## Steps

1. Load `pr-description` and run its Steps 1 and 2: it detects the base (a stacked branch gets its parent, never the trunk) and tells the user, who confirms or corrects it. A base it names as `origin/<name>` is `<name>` on GitHub. A corrected base means a new range
2. Write the body with `pr-description` from the confirmed range, until its check exits 0
3. Derive the title from the branch name and the commits in range: `feat/add-error-boundary` becomes `feat: add shared error boundary`
4. Run `node ~/.claude/skills/create-pr/scripts/pr-ready.js "<title>"` in the repo. A `pr/title` hit: fix the title and run it again. A `pr/not-pushed` or `pr/stale-remote` hit: tell the user the push command it prints and stop. Done when it exits 0
5. Show the base, title, and body. The guard's approval prompt for `gh pr create` is the user's confirmation, so do not ask a second time in chat
6. Run the command below with the base, title, and body verbatim. Report the PR URL it prints. The command was denied (the user said no, or no one could approve it): report "Draft PR not created" with the title and body so the user can open it by hand

No emojis, attribution, or commentary in the title or body.

## The Command

```bash
gh pr create --draft \
  --base "master" \
  --title "feat: add shared error boundary" \
  --body "$(cat <<'BODY'
## What
- Added a shared `ErrorBoundary` and fallback to `ui-components`.
...
BODY
)"
```

The quoted `<<'BODY'` delimiter keeps backticks and `$` in the body literal, so code spans and package names reach GitHub unexpanded.
