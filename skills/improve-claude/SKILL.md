---
name: improve-claude
description: Analyze an instruction and add or update it across every configuration file it touches, keeping a single source of truth
argument-hint: "[rule-or-standard-to-add] [--category=<name>]"
disable-model-invocation: true
---

# Improve Configuration

Add or update one instruction across the configuration so it lives in exactly one owning file and every other file points to it.

Arguments: `$ARGUMENTS` - the rule or standard (e.g. "never use 'any' type", "always use http-status-codes package"), with an optional `--category=<name>`.

Enforced by checks, so do not re-verify them by hand: `npm --prefix ~/.claude test` (frontmatter `SK-*`, `CFG-*`, `INT-*`, links and supporting files `REF-*`, README counts and the entry-point router `DOC-*`, the rule ledger `LED-*`), the Markdown rules on every edit (`md/*`: bullets, bold, fence languages, heading depth and style, one h1, skill length, description triggers, skill references), and [scripts/duplication-audit.js](scripts/duplication-audit.js) (two skills sharing 12 or more substantive lines need a base).

Every step lands on the files as they exist now. Read counts, section names, and file lists from the files (`ls`, `grep '^#' <file>`), never from memory.

## Phase 0: Base Foundation Check (RUNS FIRST)

Before the first write to `~/.claude`, read `~/.claude/rules/config-authoring.md`, and `rules/models.md` when a tier is touched: they load on their own only when `~/.claude` is the open workspace.

Skill Bases and Primitives in `config-authoring` lists the bases and primitives and what each owns, and its rules decide where a skill change goes. For the current consumers of a base, search instead of trusting a list:

```bash
grep -l "Extends: \`<base>\`" ~/.claude/skills/*/SKILL.md
```

A consumer skill is frontmatter, an `Extends:` line, a workflow that names inherited steps, and an Overrides section with only what differs from the base:

```markdown
# My Review Variant

Extends: `review-base`

## Workflow

1. MACHINERY.md Step A - mode detection
2. review-base Routing - pick and spawn the agents
3. MACHINERY.md Step C - post findings

## Overrides

### Comment Style

[only what differs from the base]
```

Load the `writing-for-agents` primitive, and for a skill its SKILL-MECHANICS.md, and apply it to every sentence you write or edit.

## Phase 1: Categorize And Resolve Targets

Match the instruction against the Category Detection table in [ROUTING.md](ROUTING.md). A `--category=<name>` flag overrides detection. If two categories fit equally, ask the user which owns it. Then list every file the rule must touch:

```text
Category: [detected]
Owner: [the one file that states the rule]
Pointers: [files that reference the owner, from Propagation Targets in ROUTING.md]
```

## Phase 2: Search For Existing Rules

Search the owner and every candidate consumer for the concept, by keyword and by synonym:

```bash
cd ~/.claude && grep -rniE "<keyword>|<synonym>" CLAUDE.md rules agents skills/*/SKILL.md
```

- A rule with more than half the concept already exists: UPDATE it in place and merge the new guidance
- The concept is stated in more than one place already: an existing SSOT violation. Collapse it to the owner as part of this change
- Nothing matches: ADD it to the owner

## Phase 3: Check Before Prose

Apply Deterministic First from `CLAUDE.md`. When a script can catch a violation, the change IS the check: a rule in `scripts/lint/` (plugin rule, file rule, or Markdown rule), a skill script, or a guard in `scripts/hooks/`, its failing test first (`tdd`). The owner file gets a one-line pointer to the check, not the rule. Prose the check now enforces is deleted, and `node scripts/lint/rule-ledger.js` lists any hard rule whose ledger entry must change.

Done when the rule is a check with a passing test, or you can say why no script can check it. Only a rule that needs judgment goes on as prose.

## Phase 4: Eval RED Before The Edit

A prose rule goes through Testing A Document in `writing-for-agents`. Here its scenario is a case in `evals/promptfooconfig.yaml`: `vars.system` is the owner file, `vars.question` is the pressure scenario, and an `llm-rubric` names the behaviour only the new rule asks for. Add the case, then run it against the owner as it is now, before the edit:

```bash
cd ~/.claude && npm run eval -- --filter-pattern "<case description>" --repeat 3 --no-cache
```

Done when the case fails on most runs and you have recorded the excuses from the answers (`npm run eval:view`). A case that already passes tests nothing: rewrite it around what only the new rule states. A rule with no observable behaviour (formatting, a pointer) needs no case.

## Phase 5: Place It

Read the owner's headings (`grep -n '^#' <file>`) and place the rule under the most specific existing section. Create a section only when none fits. Before writing a new file or a large section, read one file of the same type for its shape ([FORMATS.md](FORMATS.md)).

When the rule concerns code, give a Bad/Good pair that matches the complexity of the file's existing examples, labelled `// Bad - [what the rule forbids]` and `// Good - [what it asks for]`.

## Phase 6: Apply

Present the proposed change: each file, the section, and a one-line summary of what changes. Wait for explicit user confirmation, then apply the edits. `config-edit-guard.js` asks the user once more before each managed file is written; that prompt is the guard, so there is no lock to create. For an existing rule, merge rather than append, and keep the file's formatting.

## Phase 7: Propagate And Sync

1. Every consumer from Phase 1 now points to the owner by name. Remove any restatement it carried
2. A change that adds, removes, or renames a skill, agent, hook, or rule file updates `README.md` (catalog tables and counts, read from `ls`), and `rules/models.md` for an agent or skill
3. Learnings from `/review` or `/extract-learning` integrate into the existing domain skill that owns the topic. There is no `learned/` folder
4. A change to how a user-invocable skill fits the flows updates the Which Entry Point table in `CLAUDE.md`. A new skill it never mentions, or a stale one it still routes to, is a router that lies

## Phase 8: Verify And Report

Run `npm --prefix ~/.claude test` and, when a skill family changed, `node ~/.claude/skills/improve-claude/scripts/duplication-audit.js`. Done when both pass. Then run the Phase 4 cases again, and every existing case whose `vars.system` is a file you changed:

```bash
cd ~/.claude && npm run eval -- --filter-pattern "<new case>|<existing cases for the changed files>" --repeat 3 --no-cache
```

Done when each new case passes on most runs and no existing case for a changed file lost a pass it had before. Then report:

```markdown
## /improve-claude Report

Instruction: [instruction]
Category: [category]

| File       | Action                            | Section   |
| ---------- | --------------------------------- | --------- |
| [owner]    | Added / Updated / Denied by guard | [section] |
| [consumer] | Pointer added / Denied by guard   | [section] |

Verification: npm test [pass count] passing; duplication audit clean
Evals: [case] RED [x/3] before, GREEN [y/3] after; existing cases for changed files [before → after]
```
