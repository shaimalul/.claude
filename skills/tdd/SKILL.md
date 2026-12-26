---
name: tdd
description: Test-driven development. The red-green-refactor loop, what a good test is, which seams tests live at, and the anti-patterns. Use when implementing new features, fixing bugs, or modifying existing logic.
user-invocable: false
---

# Test-Driven Development

Load this skill before implementation. Every section applies on every cycle.

Enforced by the test lint (`testing-patterns` lists every rule): internal mocks and spies (`no-internal-mock`, `no-internal-spy`, which also catches a spy on `Array.prototype`), tests that share state (`no-shared-test-state`), a test with no assertion (`no-assertion-free-test`), a skipped reproduction (`no-focused-or-skipped-test`), a vague name (`descriptive-test-name`). `stop-gate.js` keeps the turn going when an edited test file loses tests. Function size limits: `max-function-lines`.

When exploring the codebase, follow the `domain-modeling` consumer rules so test names and interface words match the project's domain language, and respect ADRs in the area you touch.

## When to Use TDD

- Use: new functions, hooks, services, components with logic; bug fixes; refactors that change behaviour; API endpoints
- Skip: config or env changes, documentation, styling with no logic, renames and moves with no behaviour change, types with no runtime code

## What a Good Test Is

A test verifies behaviour through a public interface, never an implementation detail. The code can change entirely; the test should not. It reads like a specification ("confirms checkout with a valid cart"), uses the public interface only, and makes one logical assertion.

## Seams: Where Tests Go

SEAM is defined in `codebase-design`. TEST ONLY AT PRE-AGREED SEAMS: before writing any test, the seams under test are written down and confirmed with the user. Agreeing them up front puts the effort on critical paths and complex logic instead of every edge case.

| Source          | How the seams arrive                                                 |
| --------------- | -------------------------------------------------------------------- |
| `/plan-task`    | The Seams Under Test table in the plan                               |
| `/plan-to-docs` | The Seams Under Test table in the phase document                     |
| `/plan-test`    | Category 0 of the grill                                              |
| Nothing yet     | Ask: "What is the public interface, and which seams should we test?" |

Prefer EXISTING seams to new ones, the HIGHEST seam that reaches the behaviour, and FEWER seams.

## Anti-Patterns

Side channel: the test checks through something other than the interface, such as querying the database. The tell: it breaks on a refactor while behaviour stays the same.

```typescript
// Bad - bypasses the interface to verify
await createUser({ name: "Alice" });
expect(await db.query("SELECT * FROM users WHERE name = ?", ["Alice"])).toBeDefined();

// Good - verifies through the interface
const user = await createUser({ name: "Alice" });
expect((await getUser(user.id)).name).toBe("Alice");
```

Tautological: the expected value is recomputed the way the code computes it, so the test can never disagree with the code. Take expected values from an independent source: a known literal, a worked example, the spec.

```typescript
// Bad - expected recomputed like the code
const expected = items.reduce((sum, i) => sum + i.price, 0);
expect(calculateTotal(items)).toBe(expected);

// Good - an independent literal
expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
```

Horizontal slicing: all the tests first, then all the code. Bulk tests verify IMAGINED behaviour and lock in a structure before you understand it. Work in VERTICAL SLICES: one test, one implementation, repeat; each test responds to what the last cycle taught you.

## The Loop

1. Do not write production code unless it makes a failing test pass
2. Do not write more of a test than is sufficient to fail
3. Do not write more production code than is sufficient to pass

RED: start with the simplest case and run the test (`npm test -- [test-file]`). The test MUST fail. If it passes, the behaviour already exists; write a different test.

GREEN: write the minimum code that passes. No error handling, optimisation, or feature the test does not require. Run the test file you touched (and the type check when the project has one); if it fails, fix the code, not the test. The full suite runs once, in Post-Implementation Verification.

REFACTOR stays in the loop, not deferred to review: `fix-review` and `implement-phase` depend on each fix landing clean. Remove duplication, simplify conditionals, name things, extract the abstractions the tests reveal. Do not change assertions, add features (a new feature is a new RED), or change the public API. Run the tests after each change; if one breaks, revert and try differently.

## Bug Fixes

1. RED: a test that reproduces the exact bug, and see it fail for that reason
2. GREEN: the smallest fix
3. Run the touched tests: the bug is fixed and nothing else broke
4. REFACTOR if needed
