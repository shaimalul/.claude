# ADR Format

ADRs live in `docs/adr/` as `NNNN-slug.md`. `check-domain-docs.js` holds the shape (name, number, one title, status); `--next-adr docs/adr` gives the next path.

## Template

```md
# {Short title of the decision}

{1-3 sentences: what is the context, what did we decide, and why.}
```

That is it. An ADR can be a single paragraph. The value is in recording THAT a decision was made and WHY, not in filling out sections.

Optional, only when they add real value: a status (`proposed | accepted | deprecated | superseded by ADR-NNNN`) when decisions get revisited, Considered Options when the rejected alternatives are worth remembering, Consequences when downstream effects are not obvious.

## When to Offer an ADR

All three must be true:

1. Hard to reverse: the cost of changing your mind later is meaningful
2. Surprising without context: a future reader will look at the code and wonder "why on earth did they do it this way?"
3. The result of a real trade-off: there were genuine alternatives and you picked one for specific reasons

If a decision is easy to reverse, skip it, you will just reverse it. If it is not surprising, nobody will wonder why. If there was no real alternative, there is nothing to record beyond "we did the obvious thing."

## What Qualifies

- Architectural shape. "The write model is event-sourced, the read model is projected into Postgres."
- Integration patterns between contexts. "Ordering and Billing communicate via domain events, not synchronous HTTP."
- Technology choices that carry lock-in: database, message bus, auth provider, deployment target. Not every library, just the ones that would take a quarter to swap out.
- Boundary and scope decisions. "Customer data is owned by the Customer context; other contexts reference it by ID only." The explicit no-s are as valuable as the yes-s.
- Deliberate deviations from the obvious path. "We use manual SQL instead of an ORM because X." These stop the next engineer from "fixing" something that was deliberate.
- Constraints not visible in the code. "We cannot use AWS because of compliance requirements."
- Rejected alternatives when the rejection is non-obvious, so nobody suggests them again in six months.

## What Does Not Qualify

- Library picks you could swap in an afternoon
- Anything already enforced by a linter or the type system
- Restatements of a rule that already lives in `AGENTS.md`, `CLAUDE.md`, or `rules/`
