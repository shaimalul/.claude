# CONTEXT.md Format

`CONTEXT.md` is a glossary and nothing else: not a spec, not a scratch pad, not a place for implementation decisions. `check-domain-docs.js` holds the shape (one h1, one or two sentences per term, no code, paths, or calls); this file holds the judgment.

## Structure

```md
# {Context Name}

{One or two sentence description of what this context is and why it exists.}

## Language

**Order**:
A customer's request for goods, from submission until it is fulfilled or cancelled.
_Avoid_: Purchase, transaction

**Customer**:
A person or organization that places orders.
_Avoid_: Client, buyer, account
```

## Rules

- Be opinionated. When multiple words exist for the same concept, pick the best one and list the others under `_Avoid_`
- Define what a term IS, not what it does
- Only terms unique to this context. General programming concepts (timeouts, error types, utility patterns) do not belong, even when the project uses them heavily
- Group terms under subheadings when natural clusters emerge. A flat list is fine when all terms belong to one cohesive area
- Flag conflicts explicitly. A term used ambiguously, not yet resolved, goes under a "Flagged ambiguities" heading with the competing readings

## Single vs Multi-Context Repos

Most repos have one context: one `CONTEXT.md` at the repo root, ADRs in `docs/adr/`.

Multiple contexts: a `CONTEXT-MAP.md` at the repo root lists the contexts, where they live, and how they relate. Each context keeps its own `CONTEXT.md` and `docs/adr/` beside its code; system-wide ADRs stay in the root `docs/adr/`.

```md
# Context Map

## Contexts

- [Ordering](./src/ordering/CONTEXT.md) - receives and tracks customer orders
- [Billing](./src/billing/CONTEXT.md) - generates invoices and processes payments

## Relationships

- Ordering to Billing: Ordering emits `OrderPlaced` events; Billing consumes them to generate invoices
```

When multiple contexts exist, infer which one the current topic relates to. If unclear, ask.
