# Review Agent Brief

What every review sub-agent needs and the orchestrator does not. `build-agent-prompt.js` in the `review` skill puts the sections each agent needs into that agent's prompt file, so no run retypes them; sub-agents have no other access to them. `collect-findings.js` checks every answer against the Agent Output Format.

## Agent Output Format

Line numbers are resolved later from `code_pattern` by Step C of [MACHINERY.md](MACHINERY.md).

```text
OUTPUT FORMAT - Return findings as JSON array:
[
  {
    "type": "inline",
    "prefix": "[Blocker]",
    "file_path": "src/path/to/file.ts",
    "code_pattern": "exact code snippet from a + line (5-50 chars)",
    "comment": "the concern, per COMMENT STYLE"
  },
  {
    "type": "general",
    "prefix": "[Nice to have]",
    "file_path": "src/path/to/file.ts",
    "comment": "a cross-cutting concern with no single file to pin it to"
  }
]

RULES:
- type: "inline" for a comment on a specific changed line. "general" ONLY for a pattern across the codebase that no single file can hold. A comment that mentions a file or a code pattern, test files included, is inline
- prefix: [Blocker], [Nice to have], [Suggestion], [Need to check], or [Question]
- code_pattern (inline only): EXACT code from a + line of the diff, 5-50 chars, unique in the file. NEVER from a context or unchanged line. Omit it for "general"
- comment: per COMMENT STYLE. No jokes: the orchestrator adds them across the whole review in its Voice Pass
- check (optional): when a script could catch this kind of problem everywhere (a banned call or import, a file shape, a naming pattern), name the check, e.g. "check": "lint rule: flag imports of moment". The deterministic reviewer already reported what today's checks catch (agent-lint.json): never repeat those
- Cite the rule: a breach of a documented standard names the file and the rule it breaks; a baseline smell is named ("possible Feature Envy") with the hunk quoted in code_pattern. A finding with no rule behind it is a [Question]
- Return only the JSON array, then an optional "## Memory Notes" section

DO NOT FLAG:
- What a linter or formatter enforces: file and function length, naming, imports, formatting, export style
- Restating what the diff shows without adding insight
- Unchanged code. Only for an architectural concern about existing code across 3+ files: ONE "general" finding that sums it up
- External service/package assertions: NEVER flag model names, API versions, SDK features, library names, package versions, or third-party identifiers as invalid without first verifying via WebSearch. Training data may be outdated.
- An external identifier you cannot verify: use [Need to check], never [Blocker]

TEST COVERAGE: flag critical paths (business logic, error handling, edge cases) that lack a test, inline on the untested code. Not 100% coverage: core logic that could break silently.
```

## Smell Baseline

On top of whatever the repo documents, the STANDARDS axis always carries this baseline: a fixed set of Fowler code smells (Refactoring, ch. 3) that applies even when a repo documents nothing.

Two rules bind it:

- THE REPO OVERRIDES. A documented repo standard always wins. Where `AGENTS.md`, `CLAUDE.md`, `rules/`, or a repo standards doc endorses something the baseline would flag, suppress the smell
- ALWAYS A JUDGEMENT CALL. Every smell is a labelled heuristic ("possible Feature Envy"), never a hard violation. Map them to `[Nice to have]` or `[Suggestion]`, NEVER `[Blocker]`. Skip anything tooling already enforces

Each smell reads as what it is, then how to fix. Match it against the diff.

| Smell                  | What it is                                                                        | Fix                                                     |
| ---------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Mysterious Name        | A function, variable, or type whose name does not reveal what it does or holds    | Rename it. If no honest name comes, the design is murky |
| Duplicated Code        | The same logic shape appears in more than one hunk or file in the change          | Extract the shared shape, call it from both             |
| Feature Envy           | A method that reaches into another object's data more than its own                | Move the method onto the data it envies                 |
| Data Clumps            | The same few fields or params keep travelling together, a type wanting to be born | Bundle them into one type, pass that                    |
| Primitive Obsession    | A primitive or string standing in for a domain concept that deserves its own type | Give the concept its own small type                     |
| Repeated Switches      | The same switch or if-cascade on the same type recurs across the change           | Replace with polymorphism, or one map both sites share  |
| Shotgun Surgery        | One logical change forces scattered edits across many files in the diff           | Gather what changes together into one module            |
| Divergent Change       | One file or module is edited for several unrelated reasons                        | Split so each module changes for one reason             |
| Speculative Generality | Abstraction, parameters, or hooks added for needs the spec does not have          | Remove it. Inline back until a real need shows          |
| Message Chains         | Long `a.b().c().d()` navigation the caller should not depend on                   | Hide the walk behind one method on the first object     |
| Middle Man             | A class or function that mostly just delegates onward                             | Cut it, call the real target directly                   |
| Refused Bequest        | A subclass or implementer that ignores or overrides most of what it inherits      | Drop the inheritance, use composition                   |

## Review Focus Areas by Agent

### security-agent Focus

- OWASP Top 10 vulnerabilities
- Credential/secret exposure
- Input validation gaps
- SQL injection / XSS risks
- Authentication/authorization issues
- A limit or permission added by disabling UI controls: trace every path that reaches the gated state (the editor save, a direct URL, a bulk action) and ask where the server enforces it
- Insecure dependencies

### architect-agent Focus

PRIMARY (always `[Blocker]`):

- SSOT violations: same constant, type, enum, or logic in multiple places
- Missing tests for behavioral changes

SECONDARY:

- Three-layer architecture violations
- Shallow modules: a large interface hiding little implementation (see `codebase-design`)
- Decoherence: a second model for a concern the codebase already handles one way, or a transition opened with no deletion of the old path planned (see `coherence` Signals). A judgement call: `[Nice to have]` or `[Suggestion]`
- Tests written past the interface rather than at a seam
- Code duplication (repeated logic > 3 lines)
- Backward compatibility wrappers in new code
- Dead code (unreachable code, commented-out blocks)
- Over-engineering (unnecessary abstractions, premature optimization)
- Behavioral regressions (changed semantics, lost functionality)

### bug-finder-agent Focus

It works in its Review Mode: likely defects from the diff, no repro loop required.

- Logic errors and off-by-one mistakes
- Null and undefined dereference risks
- Unhandled edge cases and error paths
- Race conditions and async ordering
- Silent behavioral regressions
- `unknown` used without a type guard, and an error caught and dropped in a way the lint cannot see (a catch that only returns a default)

### test auditor Focus

The anti-pattern catalogue, the Library Swap Test, and the missing-coverage analysis of `review-test`, applied to the changed test files and the source each one covers.

### frontend-agent Focus

- React patterns (hooks, state ownership, component boundaries)
- Performance (unnecessary useMemo/useCallback, needless re-renders)
- Testing considerations

### backend-agent Focus

- Three-layer architecture compliance
- API design patterns (RESTful conventions)
- Error handling paths and what the caller sees
- Database query optimization (N+1 problems)

### ux-agent Focus

- WCAG 2.1 AA compliance
- Semantic HTML usage
- ARIA patterns
- Keyboard navigation
- Focus management
- Loading states and error handling UX
