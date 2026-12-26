---
name: review
description: Review the current branch's changes or a GitHub PR with specialist agents, against the repo's standards and the spec. Use when code is ready to check, when asked to review a branch, a diff, or a PR URL.
argument-hint: "[github-pr-url] [context]"
---

# Code Review

- `/review [context]` - review the current branch's changes
- `/review <github-pr-url> [context]` - review a GitHub PR and leave a pending review

Extends: `review-base` (prefixes, comment style, the two axes, the learning loop, and the scripts in its [MACHINERY.md](../review-base/MACHINERY.md)). This file adds the run order, the spec search, and the report ([REPORT.md](REPORT.md)).

Enforced by [scripts/check-review-run.js](scripts/check-review-run.js) (with [check-review-report.js](scripts/check-review-report.js) and [findings-format.js](scripts/findings-format.js); shared helpers [read-env.js](scripts/read-env.js) and [prompt-parts.js](scripts/prompt-parts.js)) at the end of every run: the deterministic reviewer ran, every routed agent answered through a built prompt, the Spec agent ran when there is a spec, the report fragment and page exist and follow REPORT.md, and a GitHub payload is the one the script built, with no prefix and no AI attribution in any comment.

## Guardrails

Whatever the diff size or the user's hurry:

- The orchestrator spawns the agents and never reviews the diff itself. A one-line diff still gets security-agent, architect-agent, and bug-finder-agent, each spawned with the Agent tool
- One PR per run. Several PR URLs: run the whole workflow once per PR, in sequence, each with its own report
- The report page `review-report.html` is written in every run, even when the user asks for a chat answer only or says not to post: chat gets its link and a short summary
- The findings are only what the agents returned. An agent that failed twice is listed as "failed"; the orchestrator never writes its findings in its place
- The run asks no questions until the report is written. The exceptions are the post question (Phase 6b) and the learning approval (Phase 7); embedded mode asks neither

## Phases

Run them in order. Every shell call starts with `. "<REVIEW_ENV>"`, the path written out literally.

### Phase 1: Start

Run Steps A and B of [MACHINERY.md](../review-base/MACHINERY.md): one call to `start-review.sh` with the arguments the user typed. Exit 1 is a STOP: report it and end the review. Exit 3 in GitHub mode: follow its fallback.

A calling skill may put three tokens in `CONTEXT`:

- `fixed-point=<sha>`: the script already used it
- `spec=<path>`: Phase 2 uses that file as the spec and skips its search
- `embedded`: another skill (`/implement-phase`) owns the run. Phase 7 only lists learning candidates and Phase 8 is skipped, so the review asks nothing and edits no configuration

### Phase 2: Find the Spec and the Standards

The Spec axis needs the originating requirement. Take the first hit:

1. `spec=<path>` from Phase 1
2. Issue references (`#123`, `Closes #45`) in `$COMMITS_FILE`, and in GitHub mode in `$ASSETS_DIR/pr_description.txt`. Fetch them per MCP-First Tool Routing, never WebFetch
3. A path passed as an argument
4. An `ai_plans/{slug}/` folder whose slug matches the branch (the PR's head branch in GitHub mode). Prefer the phase document whose Files to Add and Files to Edit overlap the diff; else the folder README. GitHub mode reads it at the PR head (`$FILES_DIR`, or the contents API at the head sha), never from the local checkout
5. A PRD or spec under `docs/` or `specs/` matching the branch or feature, read the same way
6. Nothing found, or a PR whose repo is not this checkout's `origin`: no spec. Ask nothing

Write the spec's contents to `$ASSETS_DIR/spec.md` with the Write tool. With no spec, write no `spec.md`: the Spec agent is skipped.

Write every file in the reviewed repo that documents how its code is written (`CODING_STANDARDS.md`, `CONTRIBUTING.md`, `CLAUDE.md`, `AGENTS.md`, `docs/` conventions) to `$ASSETS_DIR/standards_sources.txt`, one path per line. A documented repo standard outranks the smell baseline.

### Phase 3: Spawn the Agents

```bash
node ~/.claude/skills/review/scripts/lint-findings.js "<REVIEW_ENV>"
node ~/.claude/skills/review/scripts/build-agent-prompt.js "<REVIEW_ENV>" --all
```

[lint-findings.js](scripts/lint-findings.js) is the deterministic reviewer: it writes what the lint layer catches to `agent-lint.json`. [build-agent-prompt.js](scripts/build-agent-prompt.js) routes the changed files ([route-agents.js](scripts/route-agents.js) holds the routing table) and writes one prompt file per agent from [standards-agent.md](prompts/standards-agent.md), and from [spec-agent.md](prompts/spec-agent.md) when `spec.md` exists. It prints one line per agent: the prompt file, a tab, the agent type to spawn.

Spawn every agent it printed in ONE message, in parallel, filling every field the Agent tool requires. Each prompt is the same one line:

```text
Read <the prompt file> in full and follow it. Return only the JSON array it asks for.
```

An agent the host refuses because too many run at once is spawned again as soon as one finishes. Never drop one.

### Phase 4: Collect the Findings

Wait until every agent has answered. Write each answer verbatim to `$ASSETS_DIR/answer-<agent>.md` with the Write tool (never through a shell command: `${...}` and backticks in a `code_pattern` would expand), then:

```bash
node ~/.claude/skills/review/scripts/collect-findings.js "<REVIEW_ENV>"
```

[collect-findings.js](scripts/collect-findings.js) saves each agent's `## Memory Notes` for that agent's next review of this repo ([agent-notes.js](scripts/agent-notes.js)), checks each answer against the Agent Output Format, keeps the Spec axis in `spec-findings.json`, and merges the Standards findings into `$FINDINGS_FILE`: findings on the same code become one with the worst prefix, ranked Blocker first. A `FAIL <agent>` line: spawn that agent once more and run the script again; still failing, list it as "failed" in the report.

Then run the Voice Pass from `review-base` over `$FINDINGS_FILE` and `spec-findings.json`. A merged finding's `also` comments fold into its one comment.

### Phase 5: Prepare the Pending Review (GitHub mode)

Run Step C of [MACHINERY.md](../review-base/MACHINERY.md) up to, not including, "Post the Pending Review": `prepare-pending-review.sh` builds the payload, and every posted comment is the comment text alone (`[Blocker] undefined when no code was applied` posts as `undefined when no code was applied`). Nothing is posted yet.

### Phase 6: Write the Report

Write `$ASSETS_DIR/review-report.content.html` and build `$ASSETS_DIR/review-report.html` from it, by [REPORT.md](REPORT.md). Then show a clickable link to the page (absolute path) and a short summary with the result.

### Phase 6a: Check the Run

```bash
node ~/.claude/skills/review/scripts/check-review-run.js "<REVIEW_ENV>"
```

Each `FAIL` line says what to fix. Fix and run it again, two rounds at most. A `FAIL` still left goes into the report as a `box` headed "Run check", with the page built again, and into the chat summary.

### Phase 6b: Ask to Post (GitHub mode)

Skip when Phase 5 found no postable findings, or the user already said not to post ("Pending review skipped"). Otherwise ask with `ask_user`: "Post these comments to the PR as a pending review?" Options: Yes (recommended: nothing is published until you click "Submit review" in GitHub) and No.

- Yes: run MACHINERY Step C's "Post the Pending Review", set the report's pending review box to the matching state (REPORT.md, Pending Review States), build the page again, and tell the user the outcome with the report link
- No: set the box to "Pending review skipped" and build the page again

### Phase 7: Learning

Run the Learning Feedback Loop from `review-base`. Embedded mode: run only its Step 1 and append the candidates to the report under "Learning Candidates"; the caller runs `extract-learning` once its own work is done.

### Phase 8: Follow-up TODOs

Skip in embedded mode, or with nothing actionable. Otherwise add a todo per `[Blocker]` and worthwhile `[Nice to have]` (file and line, in_progress for a Blocker, pending for the rest) and show them in the Follow-up TODOs table in [REPORT.md](REPORT.md).
