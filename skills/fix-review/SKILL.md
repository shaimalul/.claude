---
name: fix-review
description: Fix ALL findings from a review report autonomously - blockers, nice-to-haves, suggestions. Investigate deeply, ask questions only as last resort at the end.
argument-hint: "[path to review report or AGENTS.md]"
disable-model-invocation: true
---

# Fix Review Findings

Extends: `review-base` - the severity vocabulary comes from there.

Work through EVERY finding of a `/review` report, not just the blockers: find the root cause, write a failing test, fix the cause, see the test pass.

Enforced by [start-fix.js](scripts/start-fix.js) (the report matches this checkout; every finding gets a tracker row), [check-progress.js](scripts/check-progress.js) (every row resolved, Blockers never skipped without cause, every fix names its test; [tracker.js](scripts/tracker.js) holds the row format), and `quality-gate`'s `run-checks.js` (no failure outside the baseline).

## Principles

- Resolve everything. Blockers and Nice to haves are fixed. Suggestions are fixed or skipped with a one-line reason: per `review-base`, a smell is a judgement call
- Investigate before asking. Questions are batched at the very end, and are rare
- Every fix gets a test that would have caught the issue
- No prompt needed: once triggered, process the whole report

## Phase 1: Start

```bash
node ~/.claude/skills/fix-review/scripts/start-fix.js [$ARGUMENTS]
node ~/.claude/skills/quality-gate/scripts/run-checks.js --save=<the report folder>/baseline.json
```

The first finds the report (the path given, else the newest one for this repo and branch), STOPs when its repo or branch is not this checkout's (fixes on the wrong branch never reach the reviewed code), and writes `review-progress.md` beside it with one Pending row per Standards and Spec finding. A Spec "missing or partial" or "implemented but wrong" row is a `[Blocker]`; a "not asked for" row is a `[Question]` to raise with the user, never removed silently. The second records the BASELINE: a failure in it is not a regression of yours.

## Phase 2: Fix Each Finding

Order: Blockers, then Nice to have, then Suggestions, then Need to check (investigate, then fix or dismiss with the reason). End states in the Status cell:

- `[x] Fixed - Test: <file:line>`, or `[x] Fixed (no test: <reason>)` for pure configuration, documentation, or a dependency update
- `[x] Already fixed` after checking the fix is present
- `[-] Skipped: <reason>` ("code no longer exists", "superseded by finding #X", "citation does not hold")
- `[!] Blocked: <what failed>` after two failed attempts, or a test red for a reason outside the finding. It also goes under Questions

For each finding:

1. A finding is a HYPOTHESIS, not evidence. Confirm its cited location and rule exist; a citation that does not hold ends as `[-] Skipped: citation does not hold`, whatever its prefix
2. Root cause. NEVER fix symptoms. Always find the root cause first: trace it with the `find-bug` loop, ask what allowed it, look for the same pattern elsewhere, and read `git blame` and `git log -p --follow` on the lines
3. SSOT. Before writing a fix, search for an existing definition of the logic, constant, or type and reuse it. A bug caused by duplication: fix every copy, then consolidate to one source
4. Red, green, refactor per `tdd`, mocking only at boundaries per `testing-patterns`. The test reproduces the finding and fails before the fix. Run the related tests after it
5. A mechanical finding (a script could have caught it) also gets its check, test-first, so it cannot come back: Deterministic First in `CLAUDE.md`
6. Update the row

Before asking anything about a finding: read its history and commit messages, how other modules handle the same case, tests that show the expected behaviour, and the docs. Most questions answer themselves. Prefer a defensible choice, written down in the code or the report, over a question.

## Phase 3: Questions (last resort)

Ask only when all hold: the investigation is exhausted, no defensible choice exists, the impact justifies blocking, and it cannot be fixed and adjusted later. More than two or three questions means the investigation was not deep enough. After every finding is processed:

```markdown
## Questions (After Processing X/Y Findings)

1. [path:line] - [the question]
   - Investigated: [what you checked]
   - Options: A) [option] B) [option]
   - My recommendation: [what and why]
```

A conflict between two findings, or an unclear finding after investigation, goes here too. An answer mid-run: update the row and continue.

## Phase 4: Verify

```bash
node ~/.claude/skills/fix-review/scripts/check-progress.js <the report folder>/review-progress.md
node ~/.claude/skills/quality-gate/scripts/run-checks.js --baseline=<the report folder>/baseline.json
```

Each `FAIL row N` says what the row still needs; each `NEW` line is a failure your change introduced. Go back to each once. A finding that fails again is `[!] Blocked` and listed in Questions: do not loop. Baseline failures are reported as pre-existing.

## Phase 5: Report

A finding still failing is `[!] Blocked`, never a reason to withhold the report.

```markdown
## Review Findings - Complete

### Summary

[the table check-progress.js printed]

### Changes Made

- [file]: [the fix] - Test: [test-file:line], failed before the fix: yes/no

### Skipped and Blocked

- [path:line]: [reason, or what failed]

### Checks

[run-checks.js output: PASS, or PRE-EXISTING with the baseline failures]
```
