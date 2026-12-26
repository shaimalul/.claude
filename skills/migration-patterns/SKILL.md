---
name: migration-patterns
description: Automation, validation, and incremental cutover for moving a system between technologies. Use when planning or running a migration, a port, or an expand-contract change.
user-invocable: false
---

# Migration Patterns

How to move a system from one technology to another (REST to GraphQL, a monolith screen into a micro-frontend, one library to another) without a big bang. The coexistence window is decoherence per `coherence`: keep it short, owned, and finished.

## Write Code That Writes Code

Past about 5 files, build a transformation script instead of translating by hand; below that, hand translation is fine if the validation is still automated.

- Parse the source into a mapping (source concept to target concept), then generate the target from it
- Preserve intent (comments, business rules) over syntactic purity
- Dry run is a first-class mode: it prints what it would create or skip and writes nothing
- The script is software: tested, kept in the repo as the record of how the migration was done

## Strangler Fig Over Big Bang

- Old and new coexist; cut over one domain or module at a time, behind a flag where users see it
- Validate equivalence before each cutover, and keep the rollback path until confidence is established
- The migration is done when the old path is DELETED. One open transition per concern at a time

## Automated Results Validation

NEVER rely on manual spot-checks. Automate comparison between old and new systems:

- Run both on the same inputs and diff the outputs; the diff tool names intentional differences so only accidental ones fail
- Coverage: every source artifact has a target artifact, and references between migrated artifacts resolve
- Data pipelines: row counts, checksums on key columns, and aggregates (SUM, AVG, MIN, MAX) on numeric fields
- Regression tests built from production data catch drift after the cutover

## Environment Parity

- Generate environment variants from one parameterized template, not hand-made copies; default to staging when a parameter is missing
- NEVER hardcode environment names in migrated artifacts

## Commits

Generated output, the migration tooling, and CI or deploy config go in separate commits, so each can be reviewed and reverted alone. Tag or release only after CI validates.
