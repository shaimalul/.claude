---
name: coherence
description: Decoherence, the build-up of locally valid but incompatible ways of doing one thing, and how to keep a system coherent. Use when adding a new pattern, library, or abstraction, starting or finishing a migration, choosing between the existing way and a new one, or weighing what the next change will cost.
user-invocable: false
---

# Coherence

The coherence primitive. It owns decoherence: what it is, how to spot it, and how every change keeps a system coherent. Any skill that weighs a new pattern, a migration, or the future cost of a change cites this one and never restates it.

Source: [Decoherence](https://maevyn.codes/decoherence).

Enforced by `package-json/competing-libs` (`scripts/lint/file-rules/package-coherence.js`): two libraries for one job in a `package.json` (dates, HTTP client, global state, data fetching, forms, validation, test runners, and more). Every other signal below needs judgment.

## What Decoherence Is

DECOHERENCE is the accumulation of locally valid but mutually incompatible or redundant models within a system, until the cost of change is dominated by translating among those models and guarding against side effects. Each model made sense when it landed. Together they form a MAZE that only the people walking it every day can see.

SSOT keeps one FACT in one place. Coherence keeps one WAY per concern: one data-fetching style, one state model, one date library, one error contract. A copied constant is an SSOT violation; two working ways to do the same job is decoherence.

## How It Behaves

- It grows with CHANGE, not with time. Untouched code stays exactly as coherent as it was left, and a team or agent that changes code fast decoheres fast
- It COMPOUNDS. Every model that does not fit makes the next change slower and riskier, and each rushed change adds another. Past an inflection point the system enters the TRAP: a change anywhere requires understanding everything
- Models combine COMBINATORIALLY. Two need one translation; three need A to B, A to C, B to C, and every chain between them
- PRESSURE makes the analysis stop earlier, never run faster. A rushed patch is a decoherence deposit that charges interest
- AGENTS write code faster than reviewers absorb it. More code with the same finished work is the signature of decoherence
- It is reversible. Because it only moves with change, every change is also a chance to RECOHERE

## The Coherence Check

Run before adding a pattern, library, abstraction, or a new way to do something the system already does. Done when every step has an answer you can point at in the code.

1. Find the DOMINANT MODEL. Search the codebase for how this concern is handled today. Name it and where it lives
2. Use it. New code fits the dominant model unless step 3 shows a better one
3. A better model is a TRANSITION, not an addition. It needs an owner, a plan for every old call site, and the change that deletes the old model. Without the deletion planned, it is just a second paradigm
4. One OPEN TRANSITION per concern. Finish the current move before starting the next; a third model on a half-done move is where the maze explodes
5. Leave the touched code more coherent. Code the change already touches moves to the dominant model as part of the work

## The Future Lens

Judge a change by the NEXT CHANGE, not only by whether this one works:

- After this lands, does the next feature here read more models or fewer?
- Will this abstraction hold in a context the system does not have yet (a new platform, team, or scale), or does it encode an assumption true only today?
- Would a newcomer, or an agent with no history, find ONE obvious way to extend it?
- Does it rely on a hidden assumption (this list is sorted, this value is never zero) the next change must know? Seal it behind a SEAM per `codebase-design`
- Does it close an open transition, start one, or leave one half-done?

## Signals

| Signal                                                        | What it means                           |
| ------------------------------------------------------------- | --------------------------------------- |
| Two libraries for one job in `package.json` (the lint rule)   | An open or abandoned transition         |
| "How do we do X here?" has more than one honest answer        | No dominant model for X                 |
| Adapters whose only job is converting one model to another    | The translation tax, paid in code       |
| A small change needs edits in several unrelated styles        | Path length growing toward the TRAP     |
| Small work in one area keeps overrunning its estimate         | A maze the people outside it cannot see |
| `legacy`, `old`, `v2`, `new` in names, with both still in use | A transition left half-done             |

## The Sweet Spot

Coherence is not perfectionism. The SWEET SPOT is a few dominant models with room to adapt: new models enter as transitions and finish. Above it, every change is gold-plated and features crawl. Below it, the speed of each change falls off a cliff. A falling feature rate in a stable area is the alarm.

## Checklist

- [ ] The dominant model for the concern is named
- [ ] The change uses it, or opens a transition whose deletion is planned
- [ ] No concern carries more than one open transition
- [ ] The next change in this area is no harder than before this one

## Examples

Real-world cases, from the essay and from everyday frontend and backend work, each with its signal and the move that recoheres it: [EXAMPLES.md](EXAMPLES.md). Load it when explaining decoherence to someone, or when the case in front of you needs a precedent.

## Consumers

| Consumer             | Uses                                                      |
| -------------------- | --------------------------------------------------------- |
| `CLAUDE.md`   | One way per concern, as part of SSOT                      |
| `plan-base`          | The Coherence Check and Future Lens, as a grill branch    |
| `review-base`        | The Signals, as an architect-agent finding                |
| `architect-agent`    | The whole primitive, for design reviews and ADRs          |
| `migration-patterns` | Transitions: one open per concern, finished by a deletion |

A consumer references this file by name. It MUST NOT restate it.
