---
paths:
  - "**/*.test.*"
  - "**/*.spec.*"
  - "**/__tests__/**"
  - "**/test/**"
  - "**/tests/**"
  - "**/*.py"
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---

# Testing Requirements

## Minimum Test Coverage: 80%

Test types, chosen per the Seams section of the `tdd` skill (the highest seam that reaches the behaviour):

1. Unit tests - Individual functions, utilities, components
2. Integration tests - API endpoints, database operations
3. E2E tests - The critical user flows a plan names (Playwright)

## Test-Driven Development (TDD)

MANDATORY for new logic, bug fixes, and behavior changes. The `tdd` skill owns the loop, when to use and skip it, and the test anti-patterns (each one a `[Blocker]` in review): load it before writing a test.

## Seams (MANDATORY)

A SEAM is the public interface where behavior is observed without reaching inside. Tests live at seams, never against internals. The `codebase-design` skill owns the definition.

TEST ONLY AT PRE-AGREED SEAMS. In planned work the seams under test are written down and confirmed before any test is written: `/plan-task` and `/plan-to-docs` produce them, `/plan-test` confirms them. A one-off fix with no plan tests at the nearest existing seam the bug is observable through.

Choose seams per the Seams section of the `tdd` skill, which owns the preference order.

## Boundary Testing (MANDATORY)

Mock only at system boundaries (HTTP, DB, file I/O, time). The test lint rules block the mechanical breaks (library, internal, and fetch mocks, internal spies, sleeps, shared state, vague names, `.only`, `.skip`); `testing-patterns` lists them.

The Library Swap Test: if you swap an internal library (axios to fetch, Prisma to TypeORM) or restructure internal code, the tests still pass. Test INPUT to OUTPUT contracts, not internal implementation. Load `testing-patterns` to choose the stand-in for each boundary.

## Test Failure Discipline (STRICT)

- Treat test failures as indications that YOUR code needs fixing, not that tests are wrong
- If a test fails after your changes, fix the implementation to make the test pass
- Only modify a test if you can prove the test itself is incorrect (not just inconvenient)
- `stop-gate.js` keeps the turn going when an edited test file has fewer tests than before, unless the user asked to remove tests

## Troubleshooting Test Failures

1. Cause not obvious after one look, or the test is flaky: use bug-finder-agent for root cause analysis. A planned red test or a failure your last edit plainly caused needs no agent
2. Check test isolation
3. Verify mocks are correct
4. Fix implementation, not tests (unless tests are provably wrong)

## Post-Implementation Verification (REQUIRED)

Owned by Post-Implementation Verification in `CLAUDE.md`: the verification steps, then the quality gate when an implementation ends.
