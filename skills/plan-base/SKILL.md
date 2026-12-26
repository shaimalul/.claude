---
name: plan-base
description: Shared planning framework with domain discovery, specialist-grounded mastermind planning, vertical-slice decomposition, the seams-under-test agreement, the planning grill, the goldfish review, and the plan output format. Use when building or extending a planning skill.
user-invocable: false
---

# Planning Framework

One planning flow for every planning skill. `plan-to-docs` is its full form; the other consumers run the same flow and change only the output.

## Extending This Base

Consumers: `plan-task` (the plan in the conversation, saved to a temp file for the Goldfish Review), `plan-to-docs` (phase documents in `ai_plans/{task-slug}/` for `implement-phase`), `plan-test` (a test plan for a feature already built).

A consumer skill MUST NOT restate anything defined here. It contains only: its frontmatter, an `Extends: plan-base` declaration, an Overrides section naming each Workflow step or Mastermind step it replaces, and its own output stage. A rule for everyone changes here, not in a consumer.

## Workflow

1. Input. The task comes from `$ARGUMENTS`; if empty, ask for it. Done when the task is stated in one sentence
2. Domain Discovery. Done when the glossary terms, ADRs, docs, and any related `ai_plans/` folder are read, or confirmed absent
3. Mastermind Invocation. Done when the plan in Plan Output Format is back and every involved domain carries its specialist's answer
4. Grill Interview. Starts in the SAME turn the plan is presented. Done when every mandatory branch is resolved and the user picks stop
5. Lock Decisions. Every answer from the grill becomes a row in Decisions Locked. Done when no grill answer is missing from the table
6. Output. Owned by the consumer
7. Goldfish Review (below), on what Output wrote. Done when the user has confirmed or corrected the paraphrase, decided every finding, and the output carries the fixes

## Domain Discovery

Runs FIRST, before the mastermind is spawned. Load `domain-modeling` and follow its Consumer Rules: they own which glossary and ADR files to read, the silent skip when none exist, and the term and ADR-contradiction rules. Additionally scan `docs/` for architecture, workflow, and convention docs relevant to the task, and `ls ai_plans/` for a related plan folder.

## Mastermind Invocation

Spawn the planning agent with the Task tool. The numbered steps are the overridable unit: a consumer names the step it replaces.

```text
subagent_type: mastermind-agent
prompt: |
  Plan the implementation of this task: $ARGUMENTS

  Domain context (from CONTEXT.md, docs/adr/, docs/, ai_plans/):
  [paste what Domain Discovery found, or "none found"]

  Run your Plan Feature workflow, including Specialist Consultation: every
  involved domain is planned by its specialist, never from your own knowledge.

  1. Requirements
     Problem, user, acceptance criteria, constraints.

  2. Specialist Consultation
     Per your Plan Feature workflow. Each specialist returns the conventions
     its skills impose on this work, the existing code to copy, its risks, and
     the seams it proposes.

  3. Vertical Slice Decomposition
     Break the work into phases. Each phase is a TRACER BULLET:
     - Cuts a narrow but COMPLETE path through every layer it touches
       (schema, API, UI, tests). Vertical, NOT a horizontal slice of one layer
     - Is demoable or verifiable on its own when complete
     - Declares its BLOCKING EDGES: the phases that must complete before it
       can start. A phase with no blockers can start immediately
     - Names the convention skills its tasks follow, from step 2

     Any prefactoring goes FIRST. Make the change easy, then make the easy change.

     WIDE REFACTOR EXCEPTION. A wide refactor is one mechanical change
     (rename a column, retype a shared symbol) whose BLAST RADIUS fans across
     the codebase, so no vertical slice can land green. Sequence it as
     expand-contract:
       - EXPAND: add the new form beside the old so nothing breaks
       - MIGRATE: move call sites over in batches sized by blast radius
         (per package, per directory), each batch its own phase blocked by the
         expand, keeping CI green batch to batch
       - CONTRACT: remove the old form once no caller remains, in a phase
         blocked by every migrate batch
       When even the batches cannot stay green alone, let them share an
       integration branch that all block a final integrate-and-verify phase.

  4. Seams Under Test
     Propose the seams this work will be tested at. A seam is the public
     interface where behaviour is observed without reaching inside
     (see the `codebase-design` skill). Choose them per the Seams section
     of the `tdd` skill. Say why each one is the right place, and name the
     prior art: similar tests already in the codebase to copy.

  5. Dependency Graph
     For each phase: blocked by (or "None"), what it receives from its
     blockers, what it provides to the phases it unblocks, files to add,
     files to edit.

  6. Risk Assessment
     What could go wrong, and which decisions need to be locked.

  Return the plan in the Plan Output Format below, using the project's
  glossary vocabulary throughout.
  [paste the Plan Output Format block]
```

## Plan Output Format

````markdown
## Task Plan: [Task Name]

### Overview

[Three to five plain lines per Talking To The User in `CLAUDE.md`: what changes, what the user will see, and one concrete example]

### User Story

As a [user type], I want to [action] so that [benefit].

### Acceptance Criteria

- [ ] Criterion 1

### Specialists Consulted

| Domain   | Specialist     | Conventions it applied           |
| -------- | -------------- | -------------------------------- |
| Frontend | frontend-agent | [skills and the rules that bite] |

### Phases

| #   | Phase | Delivers (end to end) | Blocked by | Follows (convention skills) |
| --- | ----- | --------------------- | ---------- | --------------------------- |
| 1   | ...   | ...                   | None       | ...                         |

A plan that introduces a convention (a naming rule, a banned API, a layer boundary, a config key) has the phase that adds its check, per Deterministic First in `CLAUDE.md`.

### Seams Under Test

| Seam | New or Existing | What it covers | Prior art               |
| ---- | --------------- | -------------- | ----------------------- |
| ...  | ...             | ...            | [similar tests to copy] |

### Out of Scope

- [What this work explicitly does NOT include, as settled in the grill]

### Decisions Locked

Every row is something the user said or confirmed in the grill. A decision the user never made is a defect in the plan.

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| ...      | ...    | ...       |

### Risks & Considerations

- [Risk and mitigation]

### Verification

```bash
npm test
npx tsc --noEmit
npm run lint
node ~/.claude/scripts/lint/cli.js --changed=<start point>
```
````

The Verification block lists the project's own commands plus the lint CLI line; `stop-gate.js` keeps a plan open until its Verification runs the lint CLI (`scripts/lint/plan-check.js`).

Return the mastermind-agent's full plan to the user. Save any `## Memory Notes` an agent returned to `.claude/agent-memory/<agent-name>/MEMORY.md` in the project, and list the paths.

## Grill Interview

After presenting the plan, run the `grilling` protocol against it. That skill owns the technique. This section owns only what a planning grill must cover.

Returning the mastermind's plan and stopping there is an unfinished run: the plan is a draft until the user has been interviewed through it.

### Mandatory branches

Every planning grill MUST resolve these before the plan is final:

1. Seams under test. Confirm the seams the mastermind proposed. No test is written at an unconfirmed seam. Push back on new seams when an existing one reaches the behaviour, and on low seams when a higher one would do
2. Scope boundaries. What is explicitly NOT in this work
3. Error handling and failure modes for the paths being built
4. Coherence and the next change. Per `coherence`, name the dominant model each new piece follows, and settle whether the plan opens, finishes, or leaves half-done a transition. A plan that adds a second way to do something has its old way's deletion in scope or an owner and date for it
5. Conventions. Where a specialist's convention conflicts with what the code already does, ask which wins

### Build branches

Every plan built from Vertical Slice Decomposition also resolves:

- Slice granularity: too coarse or too fine? Should any phase be merged or split?
- Blocking edges: does each phase depend only on phases that genuinely gate it?
- Rollback strategy if a phase fails midway, and migration and deployment sequencing across phases
- Demo check: what can be demoed when each phase is done? No answer means a horizontal slice
- Done When must be able to fail: name the observation that would show each criterion false

### Doc updates land inline

When a branch of the interview sharpens a term or settles a hard-to-reverse decision, load `domain-modeling` and write it down THEN, not at the end:

- A resolved term updates `CONTEXT.md` immediately
- A decision that clears all three ADR gates (hard to reverse, surprising without context, the result of a real trade-off) becomes an ADR. Offer it; do not create one unasked
- A decision that fails the gates goes in the plan's Decisions Locked table and nowhere else

These are the ONLY files a planning skill writes besides its own output. It never touches source code.

### Challenge against what exists

- Contradiction with an existing doc or ADR: surface it, do not silently override
- Contradiction between what the user said and what the code does: surface it, ask which is right
- Vague or overloaded terminology: propose the canonical term

## Goldfish Review

The planner holds the whole conversation, so it shares every blind spot the plan has. A GOLDFISH reviewer reads the written plan and the code COLD, the way the agent that builds it will, and finds what the plan assumes but never says. The planner is the elephant: it remembers, drafts, and fixes. The model and the reviewer briefs are adapted from Google's [Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model) (Apache-2.0).

1. Spawn the three reviewers in [GOLDFISH.md](GOLDFISH.md) in parallel, each as the default agent. Each prompt holds the shared prompt, its brief, and the absolute paths of the plan files, and nothing else: no summary of the conversation, no rationale, no grill answers. A reviewer that knows the reasons cannot see where the plan fails to state them
2. Show the Comprehension reviewer's paraphrase word for word and ask the user whether it matches what they meant. A wrong paraphrase is a finding against the plan
3. Walk the findings with the user per `grilling`, `[Blocker]` first: fix, contest, or decline each. A fix edits the plan files; a new decision becomes a row in Decisions Locked
4. Re-review once at most, and only after a `[Blocker]` fix: re-spawn the reviewer that raised it on the edited files
