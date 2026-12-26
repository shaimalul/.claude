# Skill Mechanics

The skill-specific branch of [SKILL.md](SKILL.md): what changes when the document is a skill. Formatting rules for every file type live in `improve-claude`'s File Format Reference, not here.

## Invocation Settings

Each setting spends one of the two loads. Choose by that, not by habit:

| Setting                          | Cost                                                        | Choose when                                                                             |
| -------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Model-invocable (default)        | CONTEXT load: the description sits in the window every turn | The model must reach it on its own, or another skill must load it                       |
| `disable-model-invocation: true` | COGNITIVE load: the user is the index that must remember it | Real side effects (writes files, commits, posts) or a deliberate ritual the user starts |
| `user-invocable: false`          | No menu entry, still model-reachable                        | Pattern libraries, bases, and primitives that load silently when relevant               |

Nothing can load a `disable-model-invocation` skill (`md/skill-ref` flags the load and names the fix: tell the user to run it). So shared reference two such skills both need lives in a base or primitive, never in either of them. One skill per load: a step that needs two skills names two loads.

## Description Field

The description is the skill's top-level context pointer and the ONLY thing the model sees before deciding to invoke. For a model-reachable skill, write it as trigger conditions (`md/description-trigger` requires a "Use when ..."): the situations, verbs, and vocabulary a user actually types, one trigger per branch. For a `disable-model-invocation` skill it is human-facing: a one-line summary for the `/` menu.

## Supporting Files

Disclosed reference lives beside `SKILL.md` as supporting files, per the official layout at [Agent Skills in Claude Code](https://code.claude.com/docs/en/skills). Check that page before restructuring a skill; it can add fields and patterns after this file was written.

Enforced by `REF-02` (every supporting file is linked from `SKILL.md`) and `md/skill-length` (a `SKILL.md` stays under 250 lines). The link says when to load the file. Scripts are referenced by path and executed, not loaded into context.

## Splitting A Skill

- BY SEQUENCE: split a run of steps where the later steps tempt the agent to rush the one in front of it. Hiding only works across a real context boundary. Beware the reverse: merging two sequences exposes each step to the steps that follow, inviting premature completion
- BY INVOCATION: split off a model-invocable skill only when a distinct leading word should trigger it on its own, or another skill must reach it. The new description is permanent context load, so that independent reach has to be worth it

## Routers

When user-invocable skills multiply past what the user can hold in their head, the cure is a ROUTER that names the others and when to reach for each, not more skills. In this configuration the router is the Which Entry Point table in `CLAUDE.md`.
