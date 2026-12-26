---
name: plan-to-docs
description: Plan a task with the mastermind-agent and its specialists, grill it, then write numbered vertical-slice phase documents to ai_plans/{task-slug}/ that stay in sync as phases are built
argument-hint: "[task-description]"
disable-model-invocation: true
allowed-tools: Task, Read, Grep, Glob, Bash, Write, Edit, AskUserQuestion
model: opus
---

# Document-Driven Planning

Plan a task too big for one session, then write a folder of numbered, independently verifiable phase documents for `/implement-phase`. A task that fits in one session: `/plan-task`.

Extends: `plan-base`

## Workflow

1. Initialize (below)
2. From `plan-base`: Domain Discovery, Mastermind Invocation (with the phase sizing below), Grill Interview, Lock Decisions
3. Write the phase documents and README.md from the templates below, into `ai_plans/{task-slug}/` as `README.md`, `01-{phase-slug}.md`, `02-{phase-slug}.md`, ...
4. Goldfish Review from `plan-base`, on the README and every phase document. Record it in the README's Goldfish Review section
5. Check, then Report (below)

## Overrides

### Mastermind step 3: phase sizing

Pass this addition with Vertical Slice Decomposition: 3-8 phases, and each phase fits in a single fresh context window.

### Initialize

Derive `task-slug` from the task (kebab-case, max 40 chars). If `ai_plans/{task-slug}/` exists, ask the user: overwrite or pick a new name.

### Phase Document Template

````markdown
# Phase N: [Title]

## Goal

[1-2 sentences describing what this phase achieves]

## Why Now

[Why this phase comes at this point. What prerequisite is now available.]

## Dependencies

- Blocked by: [phase numbers that gate this one, or "None - can start immediately"]
- Receives: [what the blocking phases provide]
- Provides: [what this phase produces for the phases it unblocks]

## Conventions

- [convention skill]: [the rule the specialist said applies here]

## Seams Under Test

| Seam | New or Existing | What this phase covers at it |
| ---- | --------------- | ---------------------------- |
| ...  | ...             | ...                          |

Tests in this phase are written ONLY at these seams. They were agreed during the grill.

## Scope

In:

- [Included in this phase]

Out:

- [Deferred to later phases]

## Files to Add

- path/to/new-file.ts - description
- path/to/another.ts - description

## Files to Edit

- path/to/existing.ts - what changes and why

## Implementation Steps

1. [Action verb] [specific step]
   - Technical detail
   - Code pattern to follow

2. [Action verb] [specific step]
   - Technical detail

## Tests

Each entry names the seam it is written at.

- [ ] [seam]: [specific behaviour under test]
- [ ] [seam]: [specific behaviour under test]

## Verification

```bash
npm test -- [relevant-test-pattern]
npx tsc --noEmit
npm run lint
node ~/.claude/scripts/lint/cli.js --changed=<start point>
```

## Done When

- [ ] [Observable outcome 1]
- [ ] [Observable outcome 2]
- [ ] All verification commands pass

## Notes for Next Phase

[Bridge to Phase N+1. What patterns are established. What the next phase should know.]
````

### Generate README.md

```markdown
# [Task Name]

[1-2 paragraph description]

## Decisions Locked

| Decision | Choice        |
| -------- | ------------- |
| [topic]  | [choice made] |

## Goldfish Review

Reviewed: [YYYY-MM-DD]. Findings: [n] fixed, [n] contested, [n] declined. Paraphrase: [confirmed / corrected].

## Phase Index

| #   | File                       | Blocked by | Delivers               | Done When          | Status  |
| --- | -------------------------- | ---------- | ---------------------- | ------------------ | ------- |
| 1   | [01-phase.md](01-phase.md) | None       | [end-to-end behaviour] | [key verification] | Pending |
| 2   | [02-phase.md](02-phase.md) | 1          | [end-to-end behaviour] | [key verification] | Pending |

`/implement-phase` sets Status. A Partial phase also gets a line under the table, `Phase N re-run: start <sha>, baseline <file>`, which its re-run reads.

## How to Use

1. Work the FRONTIER: any phase whose blockers are all done. For a linear chain that is top to bottom
2. Run `/implement-phase ai_plans/{task-slug}/0N-phase.md`
3. Complete verification, tick Done When, run `/commit-all`, clear context, move to the next frontier phase

Do NOT start a phase whose blockers are unfinished.

## Out of Scope

- [Item 1 deferred]
- [Item 2 deferred]

## Generated

Created by `/plan-to-docs` on [YYYY-MM-DD].
```

### Check

```bash
node ~/.claude/skills/plan-to-docs/scripts/check-plan.js ai_plans/{task-slug}
```

[check-plan.js](scripts/check-plan.js) holds the folder to these templates ([plan-doc.js](scripts/plan-doc.js) reads them from this file): every template section, a Verification that runs the lint CLI, blockers that are earlier phases and match the Phase Index, tests only at the phase's seams, every file to edit present in the project or added by an earlier phase, every phase in the index, a dated Goldfish Review record, 3 to 8 phases. Run it from the project root. Fix each FAIL and run it again. Done when it prints `Plan check: PASS`.

### Report

List the files written with a one-line goal each, the number of phases, grill answers, Decisions Locked, and the goldfish findings fixed, contested, and declined, then the next steps:

1. Review `ai_plans/{task-slug}/README.md`
2. Commit the plan with `/commit-all` if you want it in history; `/implement-phase` also starts on uncommitted work
3. Run `/implement-phase ai_plans/{task-slug}/01-{first-phase}.md`

## Docs Stay In Sync

The phase documents are the plan's living source: `/implement-phase` builds one phase and cascades changes into the later ones, and `/review` judges each phase's diff against its document.
