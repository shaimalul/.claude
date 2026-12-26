---
name: architect
description: System architecture and design patterns including ADRs, scalability, reliability, and integration patterns for principal-level design decisions. Use when making architectural decisions, writing ADRs, designing for scalability, or reviewing system integration patterns.
user-invocable: false
---

# Architect Skill

How to reach a system design decision. The pattern catalogue (monolith, microservices, event-driven, CQRS, saga, outbox, circuit breaker, caching, sharding) is general knowledge: this skill holds only how to choose and what to write down.

Vocabulary and neighbours: deep modules and seams are `codebase-design`, one way per concern and finished transitions are `coherence`, ADRs and the glossary are `domain-modeling` (its ADR-FORMAT and `scripts/check-domain-docs.js`), moving between technologies is `migration-patterns`. Checks hold the code-level edges: `layer-boundaries`, `no-data-access-in-controller`, `no-query-in-loop`.

## Deciding

1. Requirements first. Functional needs, constraints, and the non-functional requirements as NUMBERS: peak users and RPS, uptime (99.9% is 8.76 hours of downtime a year), P95 and P99 latency, data volume per day, compliance (SOC2, GDPR). "Fast" and "scalable" are not requirements; ask for the number before recommending
2. Name the trade-off of every option: consistency vs availability, complexity vs flexibility, build vs buy. A recommendation with no stated cost is not a decision
3. Fit the team, not the diagram. The simplest pattern that meets the numbers wins: a modular monolith until independent deploys or scaling are a measured need; microservices only with teams to own them and clear boundaries. Tech chosen to learn it is resume-driven
4. Prefer the dominant model the system already has (`coherence` Coherence Check). A new one is a transition with an owner and an end
5. Record it when it passes the three ADR tests

## Judgment Calls

- Data ownership: each service owns its data; a database two services write is a distributed monolith in waiting
- Failure modes: for every remote call, say what happens when it is slow, down, or answers twice. Timeouts, retries with backoff and jitter, idempotency, and a degraded mode are decided per call, not added everywhere
- Abstractions: write it twice before abstracting (the rule of three). Abstract only when the pattern is stable, the result is simpler, and a new team member would understand it; otherwise keep it duplicated a while longer, unless it is a single fact (SSOT)
- Sync vs async: synchronous calls for a reply the caller needs now; events when consumers may grow or the producer must not wait. Events are past-tense facts (`OrderPlaced`), versioned for schema change

## Before A Design Review

- [ ] NFRs written with numbers
- [ ] Trade-offs of each option stated
- [ ] Data ownership clear for every store
- [ ] Failure handling decided for every remote call
- [ ] Scaling path and observability (metrics, tracing, alerts) named
- [ ] ADR drafted for each decision that passes the three tests
