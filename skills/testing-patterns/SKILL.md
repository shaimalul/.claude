---
name: testing-patterns
description: Boundary mocking - mock only at system edges (HTTP, DB, file I/O), never internal functions, so tests pass the Library Swap Test. Use when writing or reviewing a test that mocks, stubs, or fakes anything.
user-invocable: false
---

# Testing Conventions

Enforced by the lint on every test file (`node ~/.claude/scripts/lint/cli.js <files>`): `no-library-mock`, `no-internal-mock`, `no-internal-spy`, `no-fetch-mock`, `prefer-role-query`, `prefer-in-document`, `prefer-find-by`, `prefer-user-event`, `await-async-test-calls`, `no-unnecessary-act`, `no-sleep-in-test`, `no-shared-test-state`, `no-conditional-expect`, `no-snapshot-only-test`, `no-assertion-free-test`, `descriptive-test-name`, `no-focused-or-skipped-test`. Each message names the fix. What follows is what no script decides.

## The Library Swap Test

Swap any internal library (axios to fetch, Prisma to TypeORM, Redis to Memcached) or restructure internal code: the tests still pass. A test that breaks is coupled to the implementation; rewrite it. Only a contract change breaks a test: an endpoint, a response shape, a public signature.

Test the WHAT (input to output), not the HOW.

```text
[Test] -> [Your Code] -> [BOUNDARY] -> [Stand-in]
                              ^ mock only here
```

## Choose the Stand-in per Boundary

Classify the dependency first (`codebase-design` DEEPENING.md): in-process, local-substitutable, remote but owned, or true external. Prefer a real local stand-in to a mock: it runs the real code path.

| Boundary             | Stand-in                                         | Mock only when               |
| -------------------- | ------------------------------------------------ | ---------------------------- |
| HTTP (yours or 3rd)  | MSW in the browser or jsdom, nock in Node        | This is already the fallback |
| Postgres, Redis      | testcontainers, PGLite, a test DB, ioredis-mock  | No container runtime in CI   |
| File system          | a temp directory, memfs                          | Never                        |
| Time, randomness     | fake timers, a stubbed `Math.random`             | -                            |
| AWS / GCP / Azure    | `@aws-sdk/client-mock`; the vendor's emulator    | -                            |
| Remote service owned | a port with an in-memory adapter                 | -                            |

MSW servers fail on an unhandled request (`onUnhandledRequest: 'error'`), so a missing handler is a failure, not a silent pass.

## Design for Substitution

Pass a true-external dependency in (constructor, factory default, React Context) instead of constructing it inside, and inject config values instead of reading `process.env` in the logic, so a test never knows an env var name.

Prefer an SDK-style client, one function per operation, over one generic `fetch(endpoint, options)`: each operation is substituted alone, with no branching inside the stand-in.

## One Boundary Mock, Shared

Some boundaries have no interceptor and the vendor module is the seam: a browser SDK, an analytics client, a native module. Mocking it is legitimate. Pasting the mock into every test file is not: copies drift silently until a test passes against a shape the real module never returns.

```typescript
// Good - __mocks__/@datadog/browser-rum.ts owns the shape once; each test file is one line
vi.mock("@datadog/browser-rum");
```

A boundary mock in THREE or more test files belongs in one shared helper; two copies is a judgement call. A stub in the shared mock that no source file calls has drifted; delete it.

## What to Cover

- Behaviour a user or caller sees: rendered text, roles, values, the response
- Error states through the boundary: an HTTP 4xx/5xx from the handler, not a thrown mock
- Analytics events that matter to the product, asserted at the analytics boundary
- getByTestId stays for elements with no role, label, or text

Related: `tdd` (the loop, seams), `/plan-test` (design the cases first), `/review-test` (audit after).
