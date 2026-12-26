---
name: plan-task
description: Plan a task with the mastermind-agent and its specialists, grounded in the project's domain docs and conventions, and return the plan in the conversation.
argument-hint: "[task-description]"
disable-model-invocation: true
allowed-tools: Task, Read, Grep, Glob, Bash, Write, Edit, AskUserQuestion
model: opus
---

# Task Planning

Plan a task and return the roadmap in the conversation.

Extends: `plan-base`

## Task: $ARGUMENTS

Runs the whole `plan-base` Workflow; the Output step is owned here, and the Goldfish Review runs on what it writes.

## Overrides

### Output

Save the plan in Plan Output Format, with the Decisions Locked table filled from the grill, to `plan-{task-slug}.md` in the OS temp folder: the goldfish reviewers read it there. After the Goldfish Review, return the final plan in the conversation. Nothing is written to `ai_plans/`.

Done when the final plan is in the conversation and every grill answer and goldfish decision is in Decisions Locked.

### To Build

Building the plan here is an implementation: record the start point, the already-dirty paths, and the baseline first, and end with `quality-gate`, per Post-Implementation Verification in `CLAUDE.md`. Handing the build to mastermind-agent: pass it all three, so the gate runs once, here.

### Size Check

If the plan has more phases than one session can build, say so and tell the user to run `/plan-to-docs` with the same task. The grill answers carry over as its Decisions Locked.
