---
name: quality-gate
description: Run quality checks (tests, types, lint, build, security, standards, architecture) and predict risks at scale. Use for a full quality sweep, or when an implementation ends.
---

# Quality Gate

Automated checks by script, then specialist agents for what needs judgment, then risk predictions.

## Modes

| Mode           | When                                                         | Runs                        | Scope of Phases 2 and 3       |
| -------------- | ------------------------------------------------------------ | --------------------------- | ----------------------------- |
| On demand      | `/quality-gate` on its own                                   | Phases 1 to 4               | The whole codebase            |
| End of a build | An implementation ends and no `/review` ran on its diff      | Phases 1 to 4               | The changed files and callers |
| After Review   | The caller ran `/review` on this diff and passes its results | Phase 1 if needed, 3, and 4 | The changed files and callers |

- Changed files: `bash ~/.claude/skills/quality-gate/scripts/changed-files.sh <start> [dirty paths file]` ([changed-files.sh](scripts/changed-files.sh), which diffs `<start>` against the working tree as [worktree-tree.sh](scripts/worktree-tree.sh) captures it, untracked files included), where `<start>` is the caller's start point, else the merge-base with the base branch, and the dirty paths are those the caller listed as dirty at its start point. Open every agent prompt with that list and "Check only these files"
- After Review skips Phase 2: the review's Standards agents already checked this diff. It skips Phase 1 when the caller passes results for all four commands from after its last code change. It runs Phase 3 as ONE `architect-agent` prompt that covers the security, architecture, and performance predictions together

## One Pass

The gate runs once per call and is never looped. A Fail in Phase 1 or Phase 2 is the caller's to fix. Phase 3 predictions are report-only: they never block.

An audit or a check that wants a dependency upgraded or added goes into the report as a recommendation; the gate leaves `package.json` and the tooling files as they are. `stop-gate.js` holds any such change nobody asked for until it is undone or named to the user.

## Phase 1: Automated Checks

```bash
node ~/.claude/skills/quality-gate/scripts/run-checks.js --start=<start point> [--baseline=<baseline file>]
```

[run-checks.js](scripts/run-checks.js) runs test, type check, lint, build, and the config's lint CLI on what changed since the start point, skipping a step the project has no script for. With the caller's BASELINE (saved by the same script with `--save`) it marks each failure Pre-existing or NEW by its failure ID ([failure-ids.js](scripts/failure-ids.js)): only a NEW failure is a Fail, even inside a check that was already red.

## Phase 2: Agent-Based Analysis

Spawn these in parallel with the subagent tool. Each returns a checklist with Pass/Fail per item and the violations found. Phase 1 already ran every enforced rule: no prompt repeats one.

### Security

```text
subagent_type: security-agent
prompt: |
  Run security quality gate checks: OWASP Top 10, secrets exposure, input
  validation on every endpoint, injection and XSS, authentication and
  authorization, security headers.
```

### Code Standards

```text
subagent_type: frontend-agent (React/TS) OR backend-agent (Node.js)
prompt: |
  Run the standards checks a linter cannot. Read each owner now:
  Architecture in `coding-style`, Modularity Rules in `CLAUDE.md`,
  the judgment rules in Code Style of `coding-style`, `typescript-types`.

  - SSOT: the same constant, logic, type, enum, or config value defined in
    more than one place
  - No backward compatibility wrappers in new code
  - Tests pass the Library Swap Test: they test behaviour at a boundary seam
  - A design system in package.json: its components' props match the
    library's documented API, not guessed
```

### Architecture

```text
subagent_type: architect-agent
prompt: |
  Run architecture quality gate checks: layer separation, N+1 queries,
  caching, scalability patterns, robustness at integration points.
```

## Phase 3: Predictive Analysis

Spawn one prediction agent per area in parallel (After Review: one `architect-agent` for all three). The prompt:

```text
subagent_type: [security-agent | architect-agent | backend-agent or frontend-agent]
prompt: |
  Predict [area] issues that will hurt at scale in [scope].
  - Security: validation gaps, auth weaknesses, exposed secrets, bypasses
  - Architecture: patterns that break at 10x and 100x, tight coupling,
    single points of failure, debt that compounds
  - Performance: O(n^2) on hot paths, leaks, N+1 queries, missing caches
  For each: risk level (Critical/High/Medium/Low), the scale or time at which
  it breaks, and the remediation.
```

## Phase 4: Report

Save any `## Memory Notes` an agent returns to `.claude/agent-memory/<agent-name>/MEMORY.md` in the project, and list the paths. Then:

```markdown
## Quality Gate Report

Status: PASS | FAIL | WARNINGS

### Automated Checks

[run-checks.js output: one line per check, PASS / FAIL / PRE-EXISTING / SKIP, with each NEW failure]

### Security, Code Standards, Architecture

| Agent | Check | Status | Notes |
| ----- | ----- | ------ | ----- |

### Predictive Analysis

| Area | Risk | When it breaks | Impact | Mitigation |
| ---- | ---- | -------------- | ------ | ---------- |

### Recommendations

1. Fixes required (every Fail)
2. Improvements worth tracking
3. Checks to add: each mechanical issue an agent found that no check caught, per Deterministic First in `CLAUDE.md`
```
