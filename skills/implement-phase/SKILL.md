---
name: implement-phase
description: Implement a single phase from ai_plans folder using TDD workflow, with cascade updates to future phases when changes occur
argument-hint: "<path/to/phase.md>"
disable-model-invocation: true
allowed-tools: Task, Read, Write, Edit, Grep, Glob, Bash, AskUserQuestion
model: opus
---

# Phase Implementation with TDD

Build one phase of a `/plan-to-docs` plan test-first, review it against its phase document, run the quality gate, and carry what changed into the later phases.

Scripts: [start-phase.js](scripts/start-phase.js) (Phase 1), [cascade-refs.js](scripts/cascade-refs.js) (Phase 6), [set-phase-status.js](scripts/set-phase-status.js) (Phase 8), and `quality-gate`'s `run-checks.js` (Phases 1, 3).

## Phase 1: Start

```bash
node ~/.claude/skills/implement-phase/scripts/start-phase.js $ARGUMENTS
```

- `STOP:` (a blocker whose Status is not Done): tell the user what the line says and end. Uncommitted work never stops a phase: on a dirty tree `START` is a snapshot commit of the working tree, untracked files included, kept under `refs/implement-phase/<plan>-<NN>`. The files and the index stay as they are, and every step below compares against `START`, so it sees only this phase's edits
- Otherwise note `START`, `BASELINE`, and `FUTURE`. Write the start point sha literally, never as a shell variable, into the `/review` call, the quality gate, and the Completion Report
- `RERUN=no`: record the baseline at the start point: `node ~/.claude/skills/quality-gate/scripts/run-checks.js --start=<START> --save=<BASELINE>`. A failure in it was not caused by this phase
- `RERUN=yes` (a Partial phase): reuse both as printed, so the review still sees the whole phase and the phase's own `[!] Blocked` failures count as new

Rename the chat to `CHAT_TITLE` with `rename_chat`, then confirm it with `get_current_session`. Renaming unavailable or failed: say the title did not change, continue, and ask the user to check the title-generation setting in README.

## Phase 2: Build

Spawn mastermind-agent ONCE for the whole phase, via its Build Feature workflow. A re-run gets only the `[!] Blocked` items and the unticked Done When criteria:

```text
subagent_type: mastermind-agent
prompt: |
  Implement this phase using strict TDD.

  ## Phase Context
  [The phase document]

  ## Start point: [START]
  This skill runs the quality gate; you do not.

  ## Baseline (failures already present at the start point)
  [The failure IDs in BASELINE, or "none"]
  These failures are not yours to fix: leave them failing. Fix only failures
  your change introduces.

  ## Workflow for each implementation step
  Load `tdd` and follow its loop, one vertical slice at a time. Write tests
  ONLY at the seams in this phase's Seams Under Test table. Load
  `testing-patterns` for boundary mocking. Delegate each slice to the
  specialist that owns it; it loads the skills in this phase's Conventions
  through its own Skills section.

  Report progress after each TDD cycle, as RED and GREEN per step. This skill
  runs /review and the quality gate after you return: run neither, and request
  no separate security review. You cannot ask the user anything: return open
  questions as a list in your answer.
```

Done when the mastermind returns with every Implementation Step built. Its open questions go into the Completion Report.

## Phase 3: Verify

```bash
<the phase document's Verification block>
node ~/.claude/skills/quality-gate/scripts/run-checks.js --start=<START> --baseline=<BASELINE>
```

The script marks each failure PRE-EXISTING or NEW by its failure ID. Never mask a failure (`|| true`). A NEW failure gets two fix attempts (fix the code, never the test); still failing, mark it `[!] Blocked` and the Status becomes Partial. Keep the output: the quality gate reuses it.

## Phase 4: Check Done When

Compare the actual state with each Done When criterion, with evidence (a test name, a file). A criterion that fails: finish the work, or report it as a blocker.

## Phase 5: Review Against the Phase Document

Run `/review fixed-point=<START> spec=$ARGUMENTS embedded`: it sees only this phase's work, judges it against this phase document, asks nothing, and returns its learning candidates in its report.

- Treat the findings as leads: act on the ones with a cited rule behind them
- Fix every `[Blocker]` test-first via `tdd`, then re-run Phase 3. A Blocker still failing after two attempts, or judged a false positive, is `[!] Blocked` with the reason
- Carry `[Nice to have]` and `[Suggestion]` findings into the Completion Report rather than fixing them silently
- A Spec finding of scope creep or a missing requirement is resolved here, not deferred to the next phase

Run ONE review pass: looping until it comes back clean never converges.

## Phase 5.5: Quality Gate

Every phase ends with the quality gate on this phase's changes (since `START`), even while later phases are open. Load `quality-gate` in its After Review mode with `START`, `BASELINE`, and the Phase 3 output. Fix every new Fail test-first, two attempts each; a Fail still open is `[!] Blocked` and the Status is Partial. Pre-existing checks and predicted risks go into the Completion Report.

## Phase 6: Cascade to Later Phases

```bash
node ~/.claude/skills/implement-phase/scripts/cascade-refs.js $ARGUMENTS <START>
```

It lists each line of a later phase that names a file this phase changed. Read those lines, and the later phases for interfaces, types, and dependencies this phase changed. Update each with the edit tool, keeping its structure: a changed file or interface goes into Files to Edit, a new dependency into Dependencies, a step already done is marked "Already done in Phase X", a new prerequisite step is marked "(added from Phase X)". Above each update:

```markdown
<!-- Updated by Phase X implementation on YYYY-MM-DD -->
<!-- Change: [brief description] -->
```

An update that would break a phase already in progress: leave both files unchanged and list the conflict under Open Questions.

## Phase 7: Manual Testing

Ask with the host's question tool which manual checks pass: the UI, the API (curl or Postman), the end-to-end flow the phase delivers. Options: all pass, found an issue (fix it, then re-run Phase 3), skip. With no question tool, record "Manual testing: not verified". Manual testing never changes the Status.

## Phase 8: Status and Completion Report

```bash
node ~/.claude/skills/implement-phase/scripts/set-phase-status.js $ARGUMENTS <Done|Partial|Blocked> [--start=<START> --baseline=<BASELINE>]
```

Only Done unblocks a dependent phase. Partial (built, with `[!] Blocked` items) needs `--start` and `--baseline`, so a re-run reuses them. After the report, a Partial phase gets one question: re-run later, or accept it as it is. Accepting sets `"Done (accepted: <the [!] Blocked IDs>)"`; an accepted item is never raised again. With no question tool, say how to accept: run the same command with that status.

Save any `## Memory Notes` the mastermind or its specialists returned to `.claude/agent-memory/<agent-name>/MEMORY.md` in the project. Then show the report, every section filled or "None":

```markdown
## Phase Implementation Complete

### Phase: [number] - [title]

Path: $ARGUMENTS
Start point: [sha]
Status: Done | Partial ([!] Blocked items below) | Blocked

### Files Modified and Tests Added

- path/to/file.ts - [change]
- path/to/file.test.ts - [what it covers]

### Checks

[run-checks.js output after the last change; Review: no [Blocker] on Standards or Spec; Quality Gate: no Fail open]

### Done When

- [x] [Criterion] - [evidence]

### Review Findings Carried Forward / Predicted Risks / Learning Candidates / Open Questions / Memory Notes / Cascade Updates / Manual Testing

[One subsection each, or "None"]

### Next Phase

Done: run `/implement-phase ai_plans/[feature]/[next-phase].md`; commit with `/commit-all` whenever you choose, the next phase starts either way
Partial: re-run this phase (it reuses its start point), or accept it to unblock the next one
Blocked: [the blocker to clear first]
```

## Phase 9: Learning

When the review returned learning candidates, load `extract-learning` and run its Process from Step 2 on them, after the report. Its approval and the Partial question are the only questions after the manual test.

## Anti-Patterns

TDD anti-patterns are owned by `tdd`. This skill adds:

| Anti-Pattern                              | Correct Approach                         |
| ----------------------------------------- | ---------------------------------------- |
| Testing at a seam the phase did not agree | Tests only at Seams Under Test           |
| Looping `/review` until it is clean       | One pass, fix the Blockers               |
| Cascade updates without comment           | Always add the comment                   |
| Complete with a new failing check         | No new failure; pre-existing ones listed |
