---
name: extract-learning
description: Save reusable knowledge from this session into the skill, rule, or check that owns it. Use when asked to save or extract what was learned, or after a fix whose cause was not obvious.
---

# Extract Learning

Turn what this session learned into a durable improvement to the configuration, placed where it will actually change the next run.

Arguments: `$ARGUMENTS` - optional topic to extract (e.g. "the prisma pooling fix"). Without one, review the whole session.

Write every change to the `writing-for-agents` primitive. Route and format through `improve-claude`: its [ROUTING.md](../improve-claude/ROUTING.md) owns which file a topic lands in, and its [FORMATS.md](../improve-claude/FORMATS.md) owns the pattern format. Neither is restated here.

## Quality Gates

A candidate is extracted only when every gate passes:

- [ ] The trigger is specific: an error message, a symptom, a situation someone will hit again
- [ ] The solution was verified to work in this session
- [ ] It is reusable beyond this one fix, and would help someone hitting it in 6 months
- [ ] It is not common knowledge or a documentation lookup (link the docs instead)
- [ ] It contains no personal data. Token-shaped secrets are blocked at write time by `edit-content-guard.js`; a secret no pattern knows (a password, an internal URL) is yours to leave out

## Process

### Step 1: Identify Candidates

For each candidate, write down the problem, what made it non-obvious, the exact symptom that led there, and what would have found it faster. Drop any candidate that fails a quality gate, with the reason.

Beyond the fixes themselves, scan the session for these candidate kinds:

- NAVIGATION: the session took long to find a piece of information. A navigation pointer in the owning doc would have found it faster
- TOOL ECONOMY: the agent made an expensive tool call that a cheaper one, or a script, could replace
- NO-OPS: an instruction in a steering file that did not change what the agent did
- INFORMATION ACCESS: a crucial fact was not available to the agent (server logs, read-only access to a third-party service)
- TASTE: a design or UI preference the user showed. Find it from five signals: an explicit correction, a silent edit to a file you wrote (their value is the rule), a run of nudges (record where they landed, not the steps), a revert or a rejected variant, and a confirmed choice a fresh agent would not repeat. A taste rule records ONLY the user's taste: each one traces to their quote or diff, never to what seems like good practice. When they gave no reason, propose one marked "inferred" and get it confirmed; a wrong reason spreads to cases it does not fit. Keep it only if a fresh agent building a different component would make the same mistake. Adapted from Emil Kowalski's `learn-taste` (MIT, https://github.com/emilkowalski/skills, commit `cdc447a`)

### Step 2: Classify Mechanical vs Judgement

Apply Deterministic First from `CLAUDE.md` to each learning:

- MECHANICAL (a fixed pattern a machine can detect) becomes a CHECK, in the cheapest place the repo already has: the project's linter, pre-commit, or CI; for this setup a lint rule in `scripts/lint/`, a skill script, or a guard in `scripts/hooks/`. A repo with no guardrail at all (no pre-commit hook and no CI job running its checks) is itself a finding
- JUDGEMENT (consistency across files, matching surrounding style, domain trade-offs) becomes prose in the owning skill or rule; a review-worthy one goes to the Standards axis of `review-base`. The reviewer has the least context pressure, so coding standards are imposed at review, not by the implementing agent

Also look for the opposite: an existing prose rule a check could now enforce. Propose the check and deleting the prose.

### Step 3: Route

Find the owning file with the Category Detection table in [ROUTING.md](../improve-claude/ROUTING.md), then search it and its neighbours for the concept. An existing pattern gets UPDATED, never duplicated.

### Step 4: Propose And Confirm

Never write before the user approves. Present:

```markdown
## Proposed Learnings

Learning 1: [title]

- Kind: check | prose
- Target: [owning file, section]
- Change: [one-line summary]

Shall I apply these?
```

No question tool in this host, or the user declines: write nothing, and report each learning as "proposed, not applied".

### Step 5: Apply

After approval, write each change in the target file's existing format. Before the first write to `~/.claude`, read `~/.claude/rules/config-authoring.md`, and `rules/models.md` when a tier is touched: they load on their own only when `~/.claude` is the open workspace. A change to `~/.claude` lands there, never in the project you are working in. `config-edit-guard.js` asks the user before each managed file is written.

A check goes in through `tdd`: its failing test first, then the check. A hook check goes in `~/.claude/scripts/hooks/`, with its test in `~/.claude/scripts/hooks/tests/`. Prose goes into the owning section in the shape [FORMATS.md](../improve-claude/FORMATS.md) gives its file type.

### Step 6: Verify And Report

```bash
npm --prefix ~/.claude test
```

```markdown
## Learning Extracted

Problem: [specific problem]
Solution: [what worked]
Integrated into:

- [file] - [check added | section added or updated | proposed, not applied | denied by the config guard]
```

If nothing qualified, report which gate each candidate failed. A write the config guard denied (no one could approve it) is reported as denied, never as integrated.

## Checklist

- [ ] Every extracted item passed all quality gates
- [ ] Mechanical violations became checks, not prose
- [ ] Each learning lives in exactly one owning file
- [ ] The user approved before any write
