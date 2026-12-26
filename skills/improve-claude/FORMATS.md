# File Format Reference

The shape of each file type in this configuration, for Phase 5 of [SKILL.md](SKILL.md). What a check holds is only named here: the Markdown rules (`md/*`) run on every edit, and `npm test` runs the validators. How to WRITE the content (pointers, hierarchy, pruning) is owned by the `writing-for-agents` primitive.

## Skills (`skills/*/SKILL.md`)

```markdown
---
name: skill-name
description: What it is in a few words, then "Use when" the situations that should load it.
user-invocable: false
argument-hint: "[optional-arg]"
---

# Skill Topic Name

Opening paragraph (optional) - one to two sentences of context.

Enforced by [the checks that hold this skill's mechanical rules, by id].

## Section Name

Judgment only, with a Bad/Good pair where the judgment needs one.
```

- Checked: frontmatter keys, `name` matching the folder (SK-*), heading depth (MD-04), supporting files linked from SKILL.md (REF-02), length (`md/skill-length`), description triggers (`md/description-trigger`), skill references (`md/skill-ref`)
- `user-invocable: false` (bases, primitives, pattern libraries) or `disable-model-invocation: true` (a skill with side effects, or a ritual the user starts): choose per Invocation Settings in `writing-for-agents` SKILL-MECHANICS.md; a user-invocable skill the model may also load sets neither
- `argument-hint` only when the skill reads `$ARGUMENTS`. There is no `globs` field: a skill loads by its description
- Supporting files hold what only some branches need (`reference.md`, `examples.md`, `template.md`); scripts go in `scripts/` and are run, not loaded, by a path relative to the skill (`./scripts/helper.sh`). A short, self-contained skill stays a single `SKILL.md`

## Agents (`agents/*.md`)

```markdown
---
name: agent-name
description: "When and why to use this agent, phrased as trigger conditions."
tools: Read, Grep, Glob, Bash, Edit, Write
model: sonnet
skills: skill-one
memory: project
color: blue
---

# Agent Display Name

Role statement - one paragraph, plain text.

## Skills

- `skill-one`

## When Invoked

1. Step the agent takes on every invocation

## Memory Protocol

[See config-authoring Memory Protocol for the canonical text]
```

- Checked: name, description, known tools and keys, no pinned model, delegates exist, Memory Protocol, line budget (CFG-*, INT-07, INT-16, INT-19..INT-22)
- `model` is a tier alias that matches `rules/models.md`. `skills` in frontmatter preloads a skill in full, so name only the one every run needs; the body's `## Skills` section lists what the agent loads on demand
- `Agent` in `tools` only for an orchestrator
- Advisory-only agents (architect, product, security) set `disallowedTools: Write, Edit`
- The body never restates a listed skill: it points to it

## Rules (`rules/*.md`)

```markdown
---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# Rule Category Title

## Subsection

ALWAYS do X. NEVER do Y.
```

- Checked: h1 and h2 only (MD-04)
- A file with no frontmatter loads on every turn, so it holds only rules every task needs; anything narrower gets a `paths` glob list

## Hook Scripts (`scripts/hooks/*.js`)

Copy an existing hook for the shape. An advisory hook (sound, notes, learning) catches its own error and exits 0, so it never blocks. A guard (a PreToolUse hook that can deny) fails closed: its catch calls `denyToolUse` from `scripts/lib/hook-decision.js`, it denies a payload with no tool name, and its file name goes in the guard list in `run-node.sh`, which maps its crash to exit 2. Copy `git-guardrails.js`:

```javascript
main().catch((err) => {
  denyToolUse(
    `BLOCKED: [guard-name] could not read the tool call (${err.message}), so it fails closed.`,
  );
});
```

## Cross-File Conventions No Check Holds

- Bad/Good labels as code comments: `// Bad - [reason]` and `// Good - [description]`
- Checklists as `- [ ] Item`
