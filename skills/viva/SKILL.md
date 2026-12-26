---
name: viva
description: "Defend your own diff before anyone else reviews it: batch the non-obvious changes and quiz you on each until you can explain what it does when things go wrong."
argument-hint: "[pr-url | git range]"
disable-model-invocation: true
---

# Viva

The oral exam on your own change. Before a reviewer sees it, you show you can predict what each non-obvious part does under a concrete scenario, and say why. You can outsource the typing, never the understanding.

The interview runs on the `grilling` protocol: rounds, the question tool, STOP after asking, the stop option. One override: a viva question carries no recommended answer and no options, because in an exam the recommendation is the answer. Ask every question as free text.

The viva only reads and asks. It edits no code and commits nothing.

## Step 1: Scope The Change

- A GitHub PR URL in `$ARGUMENTS`: the PR's diff, from `gh pr diff <url>`
- Otherwise: `bash ~/.claude/skills/viva/scripts/scope.sh [git range]` ([scripts/scope.sh](scripts/scope.sh)). A range (`main..HEAD`, `abc123`, `HEAD~3..`) is diffed as given. With none, it takes the branch since it forked from its parent, plus uncommitted and untracked work; on a trunk, uncommitted work only. Its first line names the scope; it exits 1 on an empty scope

Done when you can state the scope as one PR URL or the script's `scope:` line, and it is non-empty.

## Step 2: Prepare In A Fresh Context

Dispatch one subagent (the default agent, no named specialist) with:

- The absolute path of [PREPARE.md](PREPARE.md) beside this file, which it follows
- The scope from Step 1
- Nothing from this chat: no intent, no plan, no summary of what was built

The questions must come from the code, not from the conversation that wrote it. A key derived from intent grades the user against what the code was meant to do.

It returns the BATCH MAP: every batch kept or skipped, and for each kept batch a question with a private answer key.

Done when every kept batch has a question and a key with file:line evidence. A kept batch without a grounded key goes to a fresh subagent with PREPARE.md, the scope, and only that batch (a SendMessage follow-up to the same one works too). Never write a key yourself: it would come from this chat.

Show the user the batch map: titles, files, and skip reasons. Never the keys.

## Step 3: Examine In Rounds

Each round asks one question per open batch, within the `grilling` per-round cap. Batches past the cap wait for the next round. Then STOP until the answers are in.

Grade each answer against its key. An answer PASSES when it states the key's prediction and its cause, in any words. Extra detail is fine; a right prediction without the cause is a miss.

| Answer                                      | Response                                                                                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Passes                                      | Close the batch. Add a one-line nuance only if the answer skated past something real                                                                                |
| Misses, or "I don't know", or "explain it"  | Explain what actually happens, citing file:line. Next round asks a TRANSFER question on the same concept: a new scenario, never the old one reworded                |
| Correctly describes behaviour that is a bug | Passes. Understanding the code is the bar, not endorsing it. Log the bug                                                                                            |
| Disputes the key                            | Re-trace the code. User right: say so, have a fresh subagent re-ground the key as in Step 2, close the batch. Key right: show the trace and ask a transfer question |

Transfer questions and their keys come from a fresh subagent with PREPARE.md, the batch, and the missed concept (a SendMessage follow-up works too), never from this chat.

Done when every kept batch is closed or the user takes the stop option. A batch open at the stop is UNOWNED.

## Step 4: Report

```markdown
## Viva: [branch, range, or PR]

| Batch   | Result  | Attempts | Note                    |
| ------- | ------- | -------- | ----------------------- |
| [title] | Owned   | 1        |                         |
| [title] | Unowned | 2        | [the concept still off] |

Skipped: [title] - [reason], one per line
Bugs surfaced: [file:line - what happens], or none
```

For each unowned batch, name the concept still missing and advise against handing the change to a reviewer until it is owned. Fixing a surfaced bug is the user's call: offer it, never start it.

## Quick Reference

| Term     | Meaning                                                                      |
| -------- | ---------------------------------------------------------------------------- |
| Batch    | One behaviour change, with every hunk across files that implements it        |
| Key      | Private prediction, cause, and file:line evidence, written before asking     |
| Pass     | Prediction plus cause, in the user's own words                               |
| Transfer | A new scenario on a missed concept, so the explanation cannot be echoed back |
| Unowned  | A kept batch still open when the user stopped                                |
