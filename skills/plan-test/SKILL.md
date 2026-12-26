---
name: plan-test
description: Plan production-grade tests for a built feature with the mastermind-agent and its specialists - contracts, boundary tests, edge cases, and failure modes at agreed seams - before any test is written. Use after building a feature, or when tests need designing rather than writing.
argument-hint: "[feature file path or description]"
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Bash, AskUserQuestion
model: opus
---

# Production-Grade Test Planning

LLM-generated tests tend to be shallow happy-path assertions that "just pass." This skill plans a test suite that mocks production scenarios and survives refactoring. It plans; it does NOT write test code.

Extends: `plan-base`

## Workflow

1. Input. A feature file path or description from `$ARGUMENTS`
2. Domain Discovery from `plan-base`, then Feature Understanding (below)
3. Mastermind Invocation from `plan-base`, with step 3 and step 5 replaced (below)
4. Grill Interview from `plan-base`: its mandatory branches, with Question Categories (below) in place of the build branches
5. Lock Decisions from `plan-base`
6. Output: Test Plan, then Next Steps (below)

## Overrides

### Feature Understanding

Before asking any questions, gather context automatically:

1. If `$ARGUMENTS` is a file path, read the file(s)
2. If `$ARGUMENTS` is a description, search the codebase for relevant files
3. For each file found, identify:
   - Public API surface (exports, function signatures, component props)
   - External dependencies (HTTP calls, DB queries, file I/O, timers)
   - State transitions (loading/error/success, finite state patterns)
   - Error handling paths (try/catch, error boundaries, fallback UI)
   - Configuration dependencies (env vars, config objects, feature flags)
4. Search for existing test files (`*.test.ts`, `*.spec.ts` alongside source)

Present a brief Feature Understanding summary:

```markdown
## Feature Understanding

Purpose: [What this feature does in one sentence]

Public contracts:

- [Exported function/component]: [input] -> [output]

Boundaries detected:

- [HTTP/DB/File/Time/Env] -> [specific usage]

Error paths found:

- [try/catch blocks, error states, fallback logic]

Current test coverage: [Existing test file found / No tests found]
```

Done when the summary is shown and its boundaries detected list is passed to the mastermind as domain context.

### Mastermind step 3: Test Design

Replaces Vertical Slice Decomposition. Each specialist consulted in step 2 loads `testing-patterns` and `tdd` through its own Skills section, and proposes, at each seam it owns:

- Contracts a consumer depends on
- Boundary scenarios: the external system unavailable, slow, or returning unexpected data
- Edge cases: boundary values, concurrency, invalid states, temporal cases
- Failure modes: partial failure, retry, idempotency, what the user sees
- Tests NOT to write: library mocks, internal calls, behaviour the types already guarantee

### Mastermind step 5: Priority Order

Replaces Dependency Graph. Rank the tests by production risk: the test that guards the worst failure comes first.

### Grill: Question Categories

Pick 2-3 questions from each category that applies; skip a category that does not. If `/plan-task` or `/plan-to-docs` already agreed the seams, load them and confirm rather than re-deriving.

- Contracts: what a consumer depends on (shape, ordering, idempotency, never throws), and who breaks when the shape changes. Offer your read of the code
- Boundaries: each external system found (did I miss one?), and what happens when it is down, slow (2s, 10s, 30s), rate-limited, or returns empty, null, malformed, or HTML
- Edge cases: boundary values of each input, concurrent calls, invalid state combinations (loading and error at once), user surprises (double-click, back, refresh mid-operation), time (midnight, timezone, DST)
- Failure modes: the worst production outcome (data loss, wrong billing, silent corruption), what the user sees, partial failure and consistency, retry and idempotency
- Library Swap Test: would the planned tests survive swapping [detected library]? Do they test the contract or the implementation?

### Output: Test Plan

It replaces Plan Output Format: pass it to the mastermind in place of that block, and present the final version after the grill. Every row comes from a specialist answer or a grill answer:

````markdown
## Test Plan: [Feature Name]

### Contracts Under Test

| #   | Contract                 | Input               | Expected Output      | Priority    |
| --- | ------------------------ | ------------------- | -------------------- | ----------- |
| 1   | [function/endpoint name] | [input description] | [output description] | High/Medium |

### Boundary Tests (Mock at HTTP/DB/FS layer)

| #   | Boundary   | Scenario        | Mock Setup                                                         | Expected Behavior |
| --- | ---------- | --------------- | ------------------------------------------------------------------ | ----------------- |
| 1   | HTTP (MSW) | API returns 500 | `http.get('/api/x', () => HttpResponse.json({}, { status: 500 }))` | Shows error state |

### Edge Case Tests

| #   | Case                  | Input                | Expected Behavior                |
| --- | --------------------- | -------------------- | -------------------------------- |
| 1   | Empty input           | `[]` / `""` / `null` | [specific behavior]              |
| 2   | Boundary value        | [max/min/zero]       | [specific behavior]              |
| 3   | Concurrent invocation | Call twice rapidly   | [no duplicate, idempotent, etc.] |

### Failure Mode Tests

| #   | Failure Scenario | Setup                             | Expected Recovery            |
| --- | ---------------- | --------------------------------- | ---------------------------- |
| 1   | Partial failure  | First call succeeds, second fails | [rollback/retry/error state] |
| 2   | Retry behavior   | Operation fails then succeeds     | [idempotent/deduped]         |

### State Transition Tests

| #   | From State | Action           | To State | Assertion           |
| --- | ---------- | ---------------- | -------- | ------------------- |
| 1   | idle       | trigger fetch    | loading  | Spinner visible     |
| 2   | loading    | success response | success  | Data rendered       |
| 3   | loading    | error response   | error    | Error message shown |

### Tests NOT to Write (Anti-Patterns)

- [Feature-specific tests to skip, from the grill: behaviour the types or a library already guarantee. The lint already blocks internal and library mocks]

### Priority Order

1. [Most critical test to write first - highest production risk]
2. [Second priority]
3. [Third priority]

### Decisions Locked

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| ...      | ...    | ...       |

````

### Next Steps

After presenting the test plan, tell the engineer:

1. Start with the first test in Priority Order, following the `tdd` loop
2. After writing the tests, run `/review` on the branch: it audits the changed tests through `review-test`
