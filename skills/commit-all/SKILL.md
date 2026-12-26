---
name: commit-all
description: Review all changes and create grouped commits following Conventional Commits
argument-hint: "[--dry-run]"
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Bash, Edit, Write
---

# Commit All Changes

Review every uncommitted change, group the changes by domain, and commit each group in Conventional Commits format.

Arguments: `--dry-run` shows the commit plan and commits nothing.

Enforced by scripts: [scripts/collect.sh](scripts/collect.sh) gathers the inputs, [scripts/check-plan.js](scripts/check-plan.js) fails a plan that drops, repeats, or invents a file, mixes tests with the code they cover, or breaks the commit message rules of `edit-content-guard.js` (`plan/*`), and prints the one commit chain; [scripts/report.sh](scripts/report.sh) writes the summary from `git log`. `S=~/.claude/skills/commit-all/scripts` below.

## Phase 0: Collect And Check The Branch

Run `bash $S/collect.sh` in the repo, and note `git rev-parse HEAD` as the START point. It prints the branch, `protected=yes|no` (Branch Safety in `git-workflow`), the staged files, the status, and the diff of every tracked change and untracked file.

On `protected=no`, commit on the current branch. On `protected=yes`, ask with the question tool:

- "Create new branch" (recommended): suggest a name from the changes (`feat/add-auth`, `fix/db-timeout`), ask for the name, run `git checkout -b <name>`
- "Commit on `<branch>`": stay

Do not unstage anything yet: the user's own staging survives until they approve the plan. Under `--dry-run` nothing is ever reset.

## Phase 1: Group The Changes

Read the whole diff from Phase 0, untracked files included, then group:

1. By feature or domain first: files that work together commit together (a component, its hook, and its service are one `feat:` commit)
2. Tests apart from implementation, in a `test:` commit
3. Docs apart from code, in a `docs:` commit
4. Config, dependency, and build changes together, in one `chore:` (or `build:`, `ci:`) commit

The type says what the change does for a reader: `feat` adds behaviour, `fix` corrects it, `refactor` keeps it, `perf` speeds it up, `style` is formatting only. The types themselves live in `git-workflow` Commit Format. A message the guard accepts can still say nothing: `feat: stuff` passes the format and tells a reader nothing. Name what changed.

## Phase 2: Doc Sync (only in repos with agent docs)

Skip this phase when the repo has no `AGENTS.md`, project `CLAUDE.md`, `CONTEXT.md`, or `docs/` folder, and for a `docs:` group. Otherwise, for each group, BEFORE the plan, so every doc edit is in the plan the user approves:

1. Run `node $S/doc-inputs.js <files of the group>` ([scripts/doc-inputs.js](scripts/doc-inputs.js)) from the repo root. It prints each file's AGENTS.md and CLAUDE.md chain, the `docs/` files its paths map to, the files on glossary- or ADR-prone paths, the glossary, and the next ADR path. Read every doc it names
2. Decide, from the diff only:
   - Does the change add a pattern, rule, or convention no doc captures yet, or change how a documented rule works?
   - Is there a new domain folder with no `AGENTS.md` where its siblings have one? A new one follows the shape of its siblings and links to its parent
   - Do any `scripts/` need updating for new file patterns?
   - Does the glossary need a new or changed term, or does the code use a term that conflicts with it (`domain-modeling` Consumer Rules)?
   - Does a decision pass the three tests in `domain-modeling` ADR-FORMAT? Then offer an ADR at the next ADR path in the plan, the decision and rationale in one line. Write it only if the user accepts the plan with it. Never create one unasked
3. Draft each doc change as a short before/after excerpt under its group in the plan: a surgical edit to the affected sections only. Write nothing yet

Never invent a rule the diff does not support. Most commits need no doc change: when every answer is no, go to Phase 3.

## Phase 3: Plan And Confirm

Show the plan:

```text
## Commit Plan

Found [N] changed files across [M] groups:

### Commit 1: [type]: [short imperative message]
Files:
  - path/to/file1.ts (new|modified|deleted)
Docs: [doc edits from Phase 2, if any]

### Commit 2: ...
```

Write it as JSON (`[{ "message": "...", "files": [...] }, { "skip": [...] }]`) and pipe it to `node $S/check-plan.js -`. Fix every `FAIL` line and run it again. Done when it exits 0 and prints the chain. A file left out on purpose goes on the skip list and under "Skipped" in the plan.

Under `--dry-run`, stop here with "Dry run complete. No commits were created."

Otherwise ask with the question tool: "Ready to create [N] commits. How would you like to proceed?" Options: "Yes" (recommended, creates all commits as planned) and "Improve" (change the grouping or messages, then show the plan and ask again).

## Phase 4: Commit

Write the approved doc changes, then run the chain `check-plan.js` printed, exactly as printed, in ONE shell call: `git-guardrails.js` asks the user once for the whole plan, and `edit-content-guard.js` checks the messages. The call was denied (no one could approve it, or the user said no): create nothing.

## Phase 5: Report And Hand Off

Run `bash $S/report.sh <START> <N>` and show its table and its one closing line: all committed, landed some of N with what is left, or no commits created. Show skipped files separately.

Pushing is the user's call (`git-workflow` Pushing), so this skill only hands off the command. On a protected branch, say: "You're on a protected branch, so I won't suggest a push." Otherwise end with:

- To publish: `git push --set-upstream origin <current-branch>`, run by the user
- Then, for a draft PR: run `/create-pr`. It owns the PR: draft only, the parent branch as base, the body from `pr-description`, and your confirmation before anything is posted

Done when the hand-off is shown. This skill never pushes and never opens a PR.

## Error Handling

- No changes: "No changes detected. Nothing to commit."
- A git command fails: show the error and stop
- The user declines: "Commit cancelled. No changes were made."
