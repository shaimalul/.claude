---
name: writing-for-agents
description: How to write any document an agent consumes - a skill, an agent, a rule, AGENTS.md, or a doc reached by a pointer - so the agent takes the same process every run. Use when writing, editing, pruning, or diagnosing a misbehaving skill, agent, rule, or steering file.
user-invocable: false
---

# Writing For Agents

The writing primitive. Every skill, agent, rule, and the global standards in this configuration is written to it, and no other file restates it.

A document's job is to wrangle determinism out of a stochastic system. The goal is not the same OUTPUT every run, it is the same PROCESS. PREDICTABILITY is the root virtue: judge every choice against it, never against how clever or exhaustive the document reads.

When the document is a skill, also read [SKILL-MECHANICS.md](SKILL-MECHANICS.md) for invocation settings, the description field, supporting files, and routers.

Enforced by `scripts/lint/md-rules.js` on every edit (code fence language, `-` bullets, no bold, heading depth and `#` notation, one h1, `SKILL.md` length, description trigger, loads that name a loadable skill) and by the `SK-*` and `REF-*` validators in `npm test` (frontmatter keys, name, description caps, links). This file holds only what they cannot judge.

## Context Pointers

A CONTEXT POINTER is a reference held in context that names out-of-context material and encodes the condition for reaching it. A skill's description is one; a line in the global standards naming a rule file is the same object. The pointer's WORDING, not its target, decides when the agent reaches the material and how reliably. A must-have target behind a weakly worded pointer is a variance bug: sharpen the wording first, and inline the material only if sharpening fails.

A pointer states what the material is and lists the BRANCHES that should trigger reaching it (a branch is a distinct case the document handles). Every word of an always-loaded pointer costs on every turn:

- Front-load the leading word: the pointer is where it does its triggering work
- One trigger per branch. Synonyms that rename one branch are that branch written twice; collapse them
- Cut identity the body already carries

## The Two Loads

- CONTEXT LOAD is the cost of always-loaded material on the agent's window: a CLAUDE.md line, a skill description, anything in context every turn whether or not it fires
- COGNITIVE LOAD is the cost on the human: which documents exist and when to reach for each. The human is the index. It is the price of human agency, so spend it where human judgement matters and remove it where it does not

Material reached only through a pointer escapes context load at the price of the pointer's own line. Material with no pointer at all rides entirely on cognitive load.

## Information Hierarchy

A document holds STEPS (the ordered actions the agent performs) and REFERENCE (definitions, rules, facts consulted on demand). Each piece sits on a ladder ranked by how immediately the agent needs it:

1. In-file step: what the agent does every run, in order
2. In-file reference: consulted on demand while running. A flat peer-set (every rule of a review on one rung) is a fine arrangement, not a smell
3. Disclosed reference: pushed into a separate file behind a context pointer, loaded only when the pointer fires

PROGRESSIVE DISCLOSURE is the move down the ladder so the top stays legible. The cleanest test is branching: inline what every branch needs, disclose what only some branches reach. In-file reference that should be disclosed buries the steps and turns attending to them into a coin-flip.

CO-LOCATION is the within-file companion: keep a concept's definition, rules, and caveats under one heading, so reading one part brings its neighbours. Scattering fragments one meaning across many places; duplication repeats one meaning in two. The test: the document reads like documentation written for the agent. Grouped material reads that way; scattered material does not.

## Steps And Completion Criteria

Every step ends on a COMPLETION CRITERION: the condition that tells the agent the work is done.

- CLARITY: can the agent tell done from not-done? A vague bound ("understanding reached") invites PREMATURE COMPLETION, attention slipping to being done because later steps pull. Sharpen the bound first. Only if it is irreducibly fuzzy and you observe the rush, hide the later steps behind a real context boundary (a handoff or a subagent dispatch; an inline skill load leaves the later steps in context and hides nothing)
- DEMAND: how much it requires. "Every modified model accounted for" forces LEGWORK where "produce a change list" does not. Demand binds reference too: "every rule applied" carries an exhaustiveness bar through flat reference

The strongest criteria are both checkable and exhaustive.

## Leading Words

A LEADING WORD is a compact concept already in the model's pretraining that the agent thinks with while running the document: TIGHT loop, RED-capable, SEAM, TRACER BULLET, DEEP module, BLAST RADIUS, FRONTIER, FOG OF WAR. Repeated as a token, never as a sentence, it anchors a whole region of behaviour in the fewest tokens. In a body it anchors EXECUTION; in a pointer it anchors INVOCATION. Reach for an existing word before coining one: a made-up word recruits no priors, so you pay in definition tokens what a pretrained word gives free.

Hunt restatements a leading word can retire: "fast, deterministic, low-overhead" becomes TIGHT; "a loop you believe in" becomes RED. Assume every document carries restatements a leading word could retire, and go find them.

## Positive Framing

Steering by prohibition drags the forbidden behaviour into context and makes it MORE available: the negation is a weak modifier the concept overruns. State the target behaviour ("write one-line comments") so the banned one is never spoken. A prohibition earns its place only as a hard guardrail you cannot phrase positively, and even then pair it with the positive target. The NEVER rules in global standards are such guardrails; new ones must clear that bar.

## Pruning

Apply sentence by sentence when writing or editing:

- SINGLE SOURCE OF TRUTH: is this meaning already owned by a base, a primitive, a rule file, or the global standards? Reference it, never restate it
- DETERMINISTIC FIRST: could a script check this rule? Then a check owns it and the document points to the check (`CLAUDE.md`). A sentence restating what a hook or lint rule already enforces is a no-op: delete it
- THE ENVIRONMENT IS A SOURCE OF TRUTH: `package.json` scripts, config files, directory layout, `--help` output. A document restating them is a CACHE that goes stale. Cache only what looking cannot find: the unwritten convention, the reason behind a choice, the gotcha no config confesses
- RELEVANCE: does this line still bear on what the document does? Stale lines settle into SEDIMENT because adding feels safe and removing feels risky
- NO-OP: would the model behave identically with this sentence removed? Then delete the whole sentence. The test is model-relative: settle disagreements by running the document (Testing A Document), not by debate. A leading word too weak to beat the default (thorough) is a no-op; the fix is a stronger word (relentless)

## Testing A Document

A rule edit is code: it ships RED first. A sentence nobody watched fail without proves nothing, because the model may already behave that way or may ignore the sentence.

1. RED: write a PRESSURE SCENARIO that tempts the agent to break the rule (time pressure, a cheap shortcut, the user asking for it, a confident subagent report). Run it against the document WITHOUT the edit and watch it fail. Record the agent's exact excuses
2. GREEN: write the smallest edit that answers those excuses. Run the same scenario against the edited document and watch it pass
3. REPEAT: one sample is noise. Run each side at least three times; the edit earns its place when the pass rate moves
4. REFACTOR: a new excuse in a GREEN run is a loophole. Close it and run again

A scenario that passes without the edit tests nothing about the edit: rewrite it around what only the edit states. In `~/.claude` the scenarios are eval cases; `improve-claude` owns how to run them.

## Failure Modes

Diagnose a misbehaving document against these:

| Failure mode         | Symptom                                                          | Fix                                                               |
| -------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| Premature completion | It stops before the work is actually done                        | Sharpen the completion criterion with observable evidence         |
| Duplication          | Two files give contradictory guidance on one concept             | Extract to a base or primitive, reference from both               |
| Sediment             | Layers of edits nobody removed, each half-contradicting the last | Rewrite the section whole, never patch it again                   |
| Sprawl               | Too long, or grew to cover concerns it does not own              | Disclose down the ladder, split, or hand the concern to its owner |
| No-op                | Sentences that read well and change nothing                      | Cut them                                                          |
| Weak pointer         | A needed file is never read                                      | Sharpen the pointer's wording before inlining the target          |
| Untested rule        | Reads well, yet the agent breaks it under pressure               | Run it RED then GREEN (Testing A Document)                        |
