---
paths:
  - "agents/*.md"
  - "skills/**/*.md"
  - "rules/*.md"
  - "scripts/hooks/**"
  - "scripts/lib/**"
  - "scripts/tests/**"
  - "settings.template.json"
---

# Config Authoring

Loads while editing an agent, skill, rule, hook script, or the settings template. These rules govern `~/.claude` only: in any other repo, ignore this file. Model tiers live in `rules/models.md`.

## Configuration File Protection

Inside `~/.claude`, managed files change through `/improve-claude`, so every file that states a rule changes together. `config-edit-guard.js` asks the user before any agent edit to a managed file: `CLAUDE.md`, rules, agents, skills, the hook machinery (`scripts/hooks/`, `scripts/lib/`, `scripts/lint/`, `scripts/tests/`, the setup scripts in `scripts/`, `settings.template.json`), `settings.json`, CI workflows, `package.json`, `evals/`, and `.nvmrc`. In a session that approves every prompt on its own (`bypassPermissions`, `dontAsk`) the edit runs with no prompt, as an ask-list step does: `git-workflow` Shared-System Writes. `p-*` personal files are the exception.

Replace a hook script with a write to a temporary file in the same folder and one `mv` over the old file. A hook script that goes missing makes every tool call fail, including the one that would restore it. The same holds for the modules a guard requires: change an export and every caller in one write. A guard that loads a renamed export crashes, a crash denies, and every shell command is denied until the edit tool repairs it.

A hook test runs the script by hand, so it cannot prove the host reads the output. Before you count a new or changed hook output as working, trigger it once in a live session (a harmless command or a scratch file outside the repo) and confirm the agent sees the deny, the reason, or the message. How each decision is written out lives in `hook-decision.js` and `hook-output.js`. Every agent shell starts in the session folder, so a command rule that reads the project checks the folder the command `cd`s into.

## Skill Bases and Primitives

Two mechanisms keep skills from duplicating each other. Both are `user-invocable: false`.

BASES own the shared content of a family. Consumers declare `Extends: <base>` and contain ONLY their overrides.

- `review-base` - review family (review, review-test, fix-review): finding prefixes, comment style, agent routing, the fixed point, the two axes, the smell baseline, review machinery, the learning loop
- `plan-base` - planning family (plan-task, plan-to-docs, plan-test): domain discovery, specialist-grounded mastermind planning, vertical slices, the plan output format, seams under test, the planning grill
- `text-writer-base` - human-sounding text family (message-writer): voice, word swaps, AI Tells; cited by review-base, pr-description, pr-resolver-agent

PRIMITIVES own ONE concept outright, cited by name from anywhere:

- `grilling` - the decision-tree interview: rounds over the frontier, recommended answer, facts looked up not asked, the stop option
- `domain-modeling` - `CONTEXT.md` glossary, ADR format and the 3-of-3 gate, lazy creation, consumer rules
- `codebase-design` - deep modules: module, interface, depth, SEAM, adapter, leverage, locality
- `coherence` - decoherence: one dominant model per concern, transitions that finish, the next-change lens
- `tdd` - the red-green-refactor loop, what a good test is, seams, test anti-patterns
- `writing-for-agents` - how to write any agent-read document: context pointers, the two loads, information hierarchy, completion criteria, leading words, pruning
- `visual-loop` - the render, compare, critique, fix loop against references: shots, pairs, measured checks, fresh critics by median, calibration, the run ledger

Before creating or editing a skill:

1. If a base or primitive already owns the concept, reference it by name - NEVER restate it
2. If two or more skills would share substantial content and nothing owns it, create the base or primitive first
3. A change that applies to the whole family goes in the BASE, not the consumer

This is SSOT applied to skills. Duplicated instructions drift, and drifted instructions give the agent contradictory guidance depending on which file it reads.

## Rule Enforcement

Rules this setup can check live in `scripts/lint/` (ESLint plugin, file rules, Markdown rules) and the guards in `scripts/hooks/`; how a rule gets there is Deterministic First in `CLAUDE.md`. A skill, agent, instruction, or plugin adds a checkable rule as a check with its test, and points to it. `scripts/lint/rule-ledger.json` lists every hard rule left in this config's prose with its check or the reason it needs judgment, and `validate-examples.test.js` runs the skills' Good examples through the file rules: `npm test` fails when either drifts.

## Memory Protocol

Every agent in `agents/*.md` declares `memory: project`, which gives it `.claude/agent-memory/<agent-name>/` in the project it works on, shared through version control. The field alone does nothing: an agent never told to use the directory leaves it empty forever.

Every agent body MUST carry this canonical protocol, either verbatim or by reference to this section:

```markdown
## Memory Protocol

Before starting, read your memory directory. Prefer what you recorded there about this
codebase over general assumptions.

After finishing, record what a future run of you would want to know: codepaths and where they
live, conventions this project actually follows, recurring findings, and decisions with their
rationale. Keep notes concise. Do not record task state, diffs, or anything `git log` already
answers.
```

Advisory-only agents (architect, product, security) set `disallowedTools: Write, Edit`, which also removes the write half of their memory. Keep it that way: staying unable to touch source code is the point. Their protocol ends with a `## Memory Notes` section in the answer, and the caller saves it to the agent's memory directory.

## Markdown Formatting

Use simple, consistent markdown:

- Use `-` (hyphen) for bullet points, never `•` (bullet character)
- No bold (`**text**`) in new or edited text - use plain text, CAPS, or headers for emphasis. Older files still carry bold; remove it when you rewrite that section, not in a sweep
- Use triple backticks with language identifier for code blocks
- Use `#` notation for headers, not underlines
