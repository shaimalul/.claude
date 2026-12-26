# Decoherence Examples

Cases for explaining decoherence or finding a precedent. Each names the competing models, the signal, and the move that recoheres it. The concept itself lives in [SKILL.md](SKILL.md).

## From The Essay

### The Pipe Patchwork

An office building replaces old pipes one failure at a time, each patch hand-crafted. Years later the owner wants an annex, which needs higher water pressure. With all old or all new pipe, the capacity calculation is routine. With an unknown mix, every patch can change the answer, even at the far end of the building.

- Signal: a routine question ("can we raise the pressure?") needs a full survey
- Recohere: replace floor by floor and FINISH; record every joint until then

### The Ship Of Theseus, Wood To Steel

Replacing a wooden ship plank by plank with wood keeps the design intact. Turning a man-of-war into a destroyer one piece at a time takes real craft, and the half-and-half vessel is worse than either.

- Signal: the system works mid-transition, so finishing feels optional
- Recohere: treat the halfway state as the most expensive one, and plan the exit from it

### Callbacks To Futures

Before futures and promises, async code had many locally sensible styles (callbacks, events, threads) that did not compose, and bugs hid at the joints. Futures took about 35 years, from the 1970s idea to JavaScript promises and C# Task in the 2010s, to become the one model. The wrapper-object overhead paid for itself because large systems became easy to reason about.

- Signal: every async call site needs to know which style its neighbour uses
- Recohere: one async model (`async`/`await` today), with adapters only at the seam to legacy APIs

### The Unix Wars

Every vendor's Unix diverged, and every company ran its own snowflake stack. Linux and free software absorbed the fragmentation into a shared base, and much of the work since has been adding coherence back.

- Signal: every team needs its own experts for its own variant
- Recohere: converge on the shared standard; fork to experiment, then bring the findings back

### AI-Assisted Codebases

The studies the essay cites:

- [Harvard, 718 companies](https://fion.ac/jellyfish.pdf): coding agents raised code written by 30% with no measurable rise in finished work; reviews took 49% longer and nearly twice as many PRs were sent back
- [Carnegie Mellon, Cursor adoption](https://arxiv.org/abs/2511.04427): a velocity jump that faded, and added complexity that stayed and caused the later slowdown
- [300,000 AI-authored commits](https://arxiv.org/abs/2603.28592): about one in eleven introduced a quality issue, and nearly a quarter of those are still in the code

- Signal: more code and more PRs, the same throughput, longer reviews
- Recohere: run the Coherence Check on every agent change, and turn down a second way even when it works

## From Everyday Code

### Three Ways To Fetch Data

`fetch` inside `useEffect` in old screens, an axios service in some features, React Query in new ones. Each works. Caching, loading states, errors, and retries now behave three ways, and a bug fix needs three versions.

- Signal: "how do we fetch here?" depends on the folder
- Recohere: React Query is the dominant model per `coding-style`; a screen moves to it whenever a change touches its fetching

### Redux Beside Context

A global store half replaced by Context. Some state lives in both, and components read whichever is nearer.

- Signal: a field updated in one store and stale in the other
- Recohere: name the target, move slice by slice, and delete each Redux slice when its last reader moves

### Two Date Libraries

`moment` in legacy code, `date-fns` in new code, raw `Date` math in between. Timezone bugs appear exactly where values cross from one to another.

- Signal: both in `package.json` (`package-json/competing-libs` reports it), with formatting helpers duplicated per library
- Recohere: one library behind one formatting module; removing the other from `package.json` is the end condition

### A Component In Two Homes

A component ported from a monolith client into a shared package while the original stays in use. Fixes land in one copy, and the copies drift.

- Signal: one component name in two packages, with diverging props
- Recohere: the shared package owns it; the monolith imports it and the old copy is deleted in the same stack. `/review` flags the leftover copy as decoherence

### Half-Done JavaScript To TypeScript

`allowJs` on, `.js` and `.ts` side by side, `any` at every crossing.

- Signal: types stop at the edge of the old code
- Recohere: convert module by module along call chains, tighten `strict` as modules finish, and set the date `allowJs` turns off

### REST And GraphQL For One Entity

A GraphQL layer added for new screens while REST still serves the same entity to old ones. Validation and field names diverge.

- Signal: one entity, two shapes, two sets of bugs
- Recohere: one source schema; generate the other from it or retire it per `migration-patterns`

### Three Error Contracts

Some services throw, some return `{ error }`, some return `null`. Every caller handles all three.

- Signal: try/catch and null checks wrapped around the same call
- Recohere: one error contract per layer, adapted at the seam
