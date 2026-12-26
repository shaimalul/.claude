---
name: review-base
description: The review base (finding prefixes, agent routing, the two axes, the learning loop) that every review skill extends. Use when editing a review skill, not for a review request.
user-invocable: false
---

# Code Review Framework

Shared rules for `/review` (local branch and GitHub PR modes) and `/fix-review`.

## Two Pillars: SSOT and Tests

Every code review MUST prioritize these two principles above all others:

### SSOT (Single Source of Truth)

SSOT violations are ALWAYS `[Blocker]` - not suggestions, not nice-to-haves.

- Every constant, type, enum, and piece of logic has ONE authoritative location
- Check: Can you change this in one place and have it propagate everywhere?
- If no: it is a BLOCKER

Examples to flag:

- Same enum/constant defined in multiple files
- Same validation logic copy-pasted across services
- Same type definition in frontend AND backend (instead of shared)
- Same business rule implemented in two places
- Same error messages hardcoded in multiple locations

### Test Coverage

Untested behavioral changes are ALWAYS `[Blocker]`.

- Every behavioral change needs a test that would fail without it
- Check: If someone reverts this change, will a test fail?
- If no: it is a BLOCKER

These are the foundation of maintainable code. Other issues (patterns, style, architecture) matter only after these are satisfied.

## Extending This Base

Every review skill inherits from this file. A consumer skill MUST NOT restate anything defined here - it declares only what it overrides.

Inherited: the prefixes, the comment style, the two axes, the learning loop, the scripts in [MACHINERY.md](MACHINERY.md) (mode, fixed point, fetching, posting), and what every sub-agent gets in [AGENT-BRIEF.md](AGENT-BRIEF.md) (output format, smell baseline, focus per agent). If a consumer needs to change a rule for everyone, change it here.

## Two Axes: Standards and Spec

Every review runs along two independent axes:

- STANDARDS: does the code follow this repo's documented standards, plus the smell baseline below?
- SPEC: does the code faithfully implement the originating issue, PRD, or phase document?

A change can pass one and fail the other:

- Follows every standard but implements the wrong thing: Standards pass, Spec fail
- Does exactly what the issue asked but breaks the project's conventions: Spec pass, Standards fail

Report the axes SEPARATELY and never merge or re-rank findings across them. One axis masking the other is exactly what the separation exists to prevent. The summary names the worst issue WITHIN each axis; it never picks a single winner across both.

If no spec can be found, the Spec axis is skipped and the report says so explicitly.

## Routing

`review/scripts/route-agents.js` owns which agent reviews which file. security-agent, architect-agent, and bug-finder-agent review every change. Frontend files also go to frontend-agent and ux-agent, backend files to backend-agent, infra files to devops-agent, LLM code to ai-agent, and test files to a test auditor (the default agent) that loads `review-test`. Each agent loads the skills in its own `## Skills` section, the only list of them.

## Finding Prefixes

Use these standardized prefixes for all review findings:

| Prefix            | Meaning                                                           | Action Required       |
| ----------------- | ----------------------------------------------------------------- | --------------------- |
| `[Blocker]`       | PR will not be approved without fixing - breaks coding principals | MUST fix before merge |
| `[Nice to have]`  | Not a blocker but better if changed                               | SHOULD fix            |
| `[Suggestion]`    | Opinionated preference (e.g., types vs enums)                     | Consider fixing       |
| `[Need to check]` | Something looks weird, worth investigating                        | Verify/explain        |
| `[Question]`      | Needs clarification or explanation                                | Respond               |

Prefixes live in the findings and the local report, where they sort and rank. They are NEVER posted to GitHub: a posted comment is the comment text alone, so it reads like a teammate, not a severity label. Step C of [MACHINERY.md](MACHINERY.md) strips them when it builds the payload.

## Comment Style Guidelines

Voice, word choice, and the AI Tells to avoid come from `text-writer-base`. This section adds only what is specific to review findings. `build-agent-prompt.js` puts it into every agent prompt. `check-review-run.js` fails a final comment that ends with a period, uses a section label such as "Why:", or names the file it sits on.

- Keep it short: max 2 sentences, or one intro sentence and a bullet list for related points on the same file
- It starts with the problem, in lowercase, like a person typing in a PR: commas more than periods, "can we", "we", "on purpose?", contractions
- Never retell what the author did. Only when the change is truly hard to follow, say it as a check: "if i understand correctly we override the same object on window on every page load, this can lead to ..."
- Raise the issue, not the fix. Name what breaks or what is missing, and leave the solution out unless the author asks or the fix is not obvious. Code examples only when words alone are unclear
- Ask when the author may know something you don't ("on purpose?", "same contract?"), so they confirm instead of being told
- Only actionable feedback: no praise
- No comment a script could make: `lint-findings.js` reports what the checks catch. A mechanical problem no check catches yet gets a `check` field naming the check to add (Deterministic First in `CLAUDE.md`)
- Prefer inline over general - if a comment references a specific file, it MUST be inline on that file, never general. General is ONLY for observations that can't be pinned to any single file.

```text
// Bad - names the anchored code, formal, hedged, capitalised, ends with a period
[Blocker] The `isSuccess ? (...) : null` expression in ActiveCookieConsentConfigureButton renders nothing when the query fails. Consider rendering the Configure button in the error state to ensure users can still configure a source.

// Good - starts with the problem, lowercase, no final period
[Blocker] one failed GET and both Configure and Edit disappear, so the user is stuck

// Bad - retells the change
[Nice to have] Here we are setting the new modules on the window object.

// Good - hard-to-follow change, said as a check
[Need to check] if i understand correctly we override the same object on window when the page loads, this can wipe modules another bundle registered

// Bad - hands over the fix
[Blocker] We are missing a build at the PR level, use `npx run build` in the workflow so broken bundles are caught.

// Good - raises the issue only
[Blocker] nothing builds at the PR level, a broken bundle only shows up after merge

// Good - a question lets the author confirm
[Nice to have] this fires for everyone, even with the flag off, on purpose?

// Bad - multi-section
[Need to check] Behavioral change: the old flow returned model from agentConfig. Why: agents may override it. Suggestion: merge both configs.

// Bad - lint-style
[Suggestion] This file exceeds 150 lines, consider splitting.
```

## Voice Pass

Each sub-agent sees only a slice of the diff, so the voice and the mix of questions and jokes are set once over the whole review. After findings are merged, and before anything is posted or reported, the orchestrator rewrites every comment, Standards and Spec, against Comment Style and the `text-writer-base` Checklist. About one comment in five gets a light joke about the code, never the author and never on a security finding. Prefixes, facts, and `code_pattern` stay as they are; only the wording changes.

## Learning Feedback Loop

Every review ends by running `extract-learning`, so a reusable rule the review found lands in the configuration file that owns it. After the report is written:

1. Collect the `[Blocker]`, `[Nice to have]`, and `[Suggestion]` findings that express a REUSABLE rule rather than a one-off bug in this diff, and every finding with a `check` field: each is a mechanical candidate whose check is the learning
2. Load `extract-learning` and run its Process from Step 2 on those candidates. It drops the ones already covered, classifies, routes, proposes, and applies what the user approves
3. Append this block to the report:

```markdown
## Learning Feedback Loop

Candidates: [count]

| Finding            | Kind                   | Owner         | Status             |
| ------------------ | ---------------------- | ------------- | ------------------ |
| [rule in one line] | mechanical / judgement | [owning file] | applied / declined |
```

If nothing survives, write: "No learnable patterns in this review." and ask nothing.

Besides the post question in GitHub mode, the approval in Step 4 of `extract-learning` is the ONLY question a review asks, and it comes after the report is complete. Done when every candidate is applied or declined.
