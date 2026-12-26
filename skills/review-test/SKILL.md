---
name: review-test
description: Audit test files for anti-patterns - finds redundant tests, implementation coupling, Library Swap Test failures, and missing edge coverage. Use when reviewing test quality.
argument-hint: "[test file path or directory]"
model: opus
---

# Test Audit

Extends: `review-base` - severity prefixes and comment style come from there.

Review existing test files against the `testing-patterns` boundary testing standard. Identify tests that are redundant, coupled to implementation, or missing critical coverage.

Core question for every test: "Would this test still pass if we swapped the internal library or restructured the code?"

## Inside `/review`

When `/review` routes the changed test files here (the test-file route in `review-base` Routing), the file list is given: skip Phase 1 and Phase 5. Run Phases 2 to 4 on the changed test files and their sources, and return every finding, missing coverage included, in the `review-base` Agent Output Format, inline on the test file. Done when every changed test file has been through Phases 2 to 4.

## Phase 1: Discovery

Determine which test files to audit:

1. If `$ARGUMENTS` is a file path ending in `.test.ts`/`.spec.ts`, read that file
2. If `$ARGUMENTS` is a directory, glob for all test files in it: `**/*.test.ts`, `**/*.test.tsx`, `**/*.spec.ts`, `**/*.spec.tsx`
3. If `$ARGUMENTS` is a source file (not a test), look for its corresponding test file
4. If no arguments, find test files changed on the current branch: run `bash ~/.claude/skills/review-base/scripts/start-review.sh` with no arguments (the Fixed Point of `review-base`, untracked files included), then keep the paths in its `$CHANGED_FILES_FILE` matching `\.(test|spec)\.(ts|tsx)$`. If none changed, or it STOPs on an empty diff, fall back to all test files in `src/`.

For each test file:

- Read the full test file
- Locate and read the corresponding source file (strip `.test`/`.spec` from the filename)
- If source file not found, note it and proceed with test-only analysis

## Phase 2: Anti-Pattern Detection

First run the scripted checks on the test files:

```bash
node ~/.claude/scripts/lint/cli.js <test files>
```

Each `claude-rules/*` problem is a finding with the fix in its message (`testing-patterns` lists the test rules). Severity: `[Blocker]` for a rule in the `BLOCKING` set of `~/.claude/skills/review/scripts/lint-findings.js`, else `[Nice to have]`. Then read each test for the anti-patterns below, which no script can judge.

### Nice to Have (Should Improve)

N2 Missing Error Path Coverage

- Detection: the source has `try/catch`, `.catch()`, error states, or HTTP error handling, and the test file has no failure scenario (no `status: 500`, no `reject`, no error assertion)
- Fix: tests for API failures, network errors, invalid data, timeout

N3 Missing Boundary Coverage

- Detection: the source calls HTTP, a database, or the file system, and the test file sets up no stand-in for it (MSW, nock, a test database)
- Fix: intercept at the boundary, per the stand-in table in `testing-patterns`

N5 Happy Path Only

- Detection: every test describes success. None covers an error state, empty data, null input, network failure, unauthorized access, or timeout
- Fix: at least one error path, one empty state, one boundary value

### Suggestion (Consider Fixing)

S1 Env Var / Config Key Coupling

- Detection: the test references `process.env.API_URL` or an internal config key
- Fix: inject the config (DI); a test must not know internal key names

S2 Redundant Tests

- Detection: several tests assert the same behaviour with trivially different inputs, or test what the types already guarantee
- Fix: one test per behaviour; triangulate only to force generalisation

S3 Snapshot Abuse

- Detection: a snapshot beside real assertions that captures a large DOM tree (over 20 lines) or a full API response (`no-snapshot-only-test` catches the snapshot-only test)
- Fix: assert specific values; snapshot only small, stable structures

S4 Negative Substring Assertions

- Detection: `expect(text).not.toContain('word')` or `not.toMatch(/word/)` as the only check on user-facing text (a tooltip, a message, a label). A "does not include X" behaviour on a list or markup is fine
- Fix: compare with the exact expected string, or with its i18n key

## Phase 3: Library Swap Test Simulation

For each test file, run this mental simulation:

1. Identify which libraries the source code uses (from Phase 1 source file read)
2. For each library, ask: "If we replaced [library] with an alternative, which tests would break?"
3. Categorize each test as:
   - PASS: the test survives a library swap (tests contract and output)
   - FAIL: the test breaks on a library swap (tests implementation)
4. Record results in the report

## Phase 4: Missing Coverage Analysis

Compare source file complexity against test coverage:

1. Count decision points in source (if/else, switch cases, try/catch, ternary operators, `?.` chains, `||`/`??` fallbacks)
2. Count test scenarios in test file
3. Flag significant gaps:
   - Untested error paths (catch blocks with no corresponding test)
   - Untested empty/null states
   - Untested conditional branches
   - Untested state transitions
4. For each gap, estimate production risk: High (data loss/corruption), Medium (degraded UX), Low (cosmetic)

## Phase 5: Audit Report

Generate the report using the severity prefixes inherited from `review-base`:

```markdown
## Test Audit Report

### Files Reviewed

| Test File | Source File | Test Count | Blockers | Warnings |
| --------- | ----------- | ---------- | -------- | -------- |
| [path]    | [path]      | X          | X        | X        |

### Summary

| Severity         | Count   | Action                    |
| ---------------- | ------- | ------------------------- |
| Blocker          | X       | Must rewrite before merge |
| Nice to have     | X       | Should improve            |
| Suggestion       | X       | Consider fixing           |
| Missing coverage | X areas | Should add tests          |

---

### [Blocker] Findings - Must Rewrite

| #   | Test File   | Line(s) | Anti-Pattern  | Current Code       | Fix                                  |
| --- | ----------- | ------- | ------------- | ------------------ | ------------------------------------ |
| 1   | [path:line] | [lines] | [lint rule]   | `vi.mock('axios')` | Use MSW: `server.use(http.get(...))` |

### [Nice to have] Findings - Should Improve

| #   | Test File   | Line(s) | Issue   | Recommendation |
| --- | ----------- | ------- | ------- | -------------- |
| 1   | [path:line] | [lines] | [N2, N3, N5] | [specific fix] |

### [Suggestion] Findings - Consider Fixing

| #   | Test File   | Issue   | Recommendation |
| --- | ----------- | ------- | -------------- |
| 1   | [path:line] | [S1-S4] | [specific fix] |

---

### Library Swap Test Results

| Test File | Current Library | Would Survive Swap? | Failing Tests                         |
| --------- | --------------- | ------------------- | ------------------------------------- |
| [path]    | axios           | Yes/No              | [list of test names that would break] |

### Missing Coverage

| Source File | Untested Scenario    | Risk   | Suggested Test                           |
| ----------- | -------------------- | ------ | ---------------------------------------- |
| [path:line] | API returns 500      | High   | `it('should show error when API fails')` |
| [path:line] | Empty array response | Medium | `it('should show empty state')`          |

---

### Action Items (Priority Order)

#### Tests to DELETE (Zero Value)

- [path:line] - [reason: e.g., "only tests that component renders without error"]
- [path:line] - [reason: e.g., "tests axios internals, not your code"]

#### Tests to REWRITE (Implementation-Coupled)

- [path:line] - [reason + what to replace with]

#### Tests to ADD (Missing Coverage)

1. [highest risk gap] - [suggested test description]
2. [second priority] - [suggested test description]
3. [third priority] - [suggested test description]
```

## Edge Cases in Auditing

- No source file found: note it in the report, skip the missing coverage analysis, still check the test file
- A test file with good and bad patterns: report the lines with bad patterns, acknowledge the good ones
- A custom test utility that wraps vi.mock: flag it if it ends up mocking production code; fine if it only sets up MSW or nock
- A legacy test file with many issues: blockers first; suggest an incremental rewrite, not a teardown

## Post-Audit

After presenting the report:

- Suggest running `/plan-test` on source files with missing coverage to design proper tests
- Reference `testing-patterns` for the correct boundary mocking patterns
- Reference `tdd` for the TDD workflow when rewriting tests
