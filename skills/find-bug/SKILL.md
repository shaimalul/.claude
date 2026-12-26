---
name: find-bug
description: Disciplined diagnosis loop for hard bugs and performance regressions (reproduce, minimise, hypothesise, instrument, fix, regression-test). Use when something is broken, throwing, failing, flaky, or slow.
argument-hint: "[error log, stack trace, file path, or bug description]"
model: opus
---

# Bug Finding

A discipline for hard bugs. Skip a phase only when you can justify skipping it out loud.

Enforced by [scripts/debug-leftovers.sh](scripts/debug-leftovers.sh): no `[DEBUG-...]` log left in a changed or untracked file (Phase 6). Many classic bug shapes are lint rules already (`effect-needs-deps`, `no-stale-state-read`, `no-query-in-loop`, `no-disable-floating-promises`, `no-open-cors`), so a bug they would have caught is also a missing-check finding.

Follow the `domain-modeling` consumer rules while exploring, so your mental model of the modules uses the project's own vocabulary, and check ADRs in the area you are touching.

## Bug Context

The bug report in `$ARGUMENTS`, or the one the caller handed over: an error log, stack trace, symptom, or file path.

## Redact

This skill has you show commands, outputs, and captured artifacts. Every secret you show is `<REDACTED>`, in every sentence of your reply, the warnings included:

- Build loops that read credentials from environment variables: `curl -H "Authorization: Bearer $API_TOKEN" ...`
- A secret the user pasted is named by where it appeared, never by its value: "Rotate the key from your curl command now; it is exposed in this conversation."
- HARD GUARDRAIL: the characters of a secret never appear in your reply, and a rotation warning is where this slips most. Write `Rotate the key from your curl command`, not `Rotate <the key itself>`
- Captured artifacts carry auth headers and cookies: quote only the lines that carry the signal

If the redacted output is not enough to diagnose the bug, say so and ask the user.

## Phase 1: Build a Feedback Loop

THIS IS THE SKILL. Everything else is mechanical.

With a TIGHT pass/fail signal that goes red on THIS bug, you will find the cause. Bisection, hypothesis testing, and instrumentation all just consume that signal. Without one, no amount of staring at code will save you.

Spend disproportionate effort here. Be aggressive. Be creative. Refuse to give up.

### Ways to construct one, roughly in this order

1. FAILING TEST at whatever seam reaches the bug: unit, integration, or e2e
2. CURL or HTTP script against a running dev server
3. CLI INVOCATION with a fixture input, diffing stdout against a known-good snapshot
4. BROWSER LOOP that drives the UI and asserts on DOM, console, or network: the built-in browser tools (`CLAUDE.md` MCP-First Tool Routing), or a Playwright script when the loop must rerun unattended
5. REPLAY A CAPTURED TRACE. Save a real request, payload, or event log to disk and replay it through the code path in isolation
6. THROWAWAY HARNESS. A minimal subset of the system, one service with mocked deps, that exercises the bug path with a single function call
7. PROPERTY OR FUZZ LOOP. For "sometimes wrong output", run 1000 random inputs and look for the failure mode
8. BISECTION HARNESS. If the bug appeared between two known states (commit, dataset, version), automate "boot at state X, check, repeat" so `git bisect run` can drive it
9. DIFFERENTIAL LOOP. Run the same input through old versus new, or two configs, and diff the outputs
10. HUMAN-IN-THE-LOOP SCRIPT. Last resort. If a human must click, drive THEM: copy [scripts/hitl-loop.template.sh](scripts/hitl-loop.template.sh), replace its example steps, and run it. Its `KEY=VALUE` output feeds back to you

### Tighten the loop

Treat the loop as a product. Once you have A loop, TIGHTEN it:

- Faster? Cache setup, skip unrelated init, narrow the test scope
- Sharper signal? Assert on the specific symptom, not "did not crash"
- More deterministic? Pin time, seed RNG, isolate the filesystem, freeze the network

A 30-second flaky loop is barely better than no loop. A 2-second deterministic one is a superpower.

### Non-deterministic bugs

The goal is not a clean repro, it is a HIGHER REPRODUCTION RATE. Loop the trigger 100 times, parallelise, add stress, narrow timing windows, inject sleeps. A 50 percent flake is debuggable. A 1 percent flake is not. Keep raising the rate until it is.

### Passes alone, fails in the suite

Another test file leaks state into this one (a global, a mock left installed, a file, a database row). The first loop finds the POLLUTER before any theory: run [scripts/find-polluter.sh](scripts/find-polluter.sh) with the target file and a runner that runs its files serially in one process. It runs each candidate then the target, and names the first pair that goes red. That pair is the loop for Phase 2.

### When you genuinely cannot build a loop

Stop and say so explicitly. List what you tried. Ask the user for one of:

- Access to an environment that reproduces it
- A redacted captured artifact (HAR file, log dump, core dump, screen recording with timestamps)
- Permission to add temporary production instrumentation

Do NOT proceed to hypothesise without a loop.

### Completion criterion

Phase 1 is done when you can name ONE COMMAND, a script path, a test invocation, a curl, that you have ALREADY RUN AT LEAST ONCE. Paste the invocation and its redacted output. It must be:

- [ ] RED-CAPABLE. It drives the actual bug code path and asserts the USER'S EXACT SYMPTOM, so it goes red on this bug and green once fixed. Not "runs without erroring"
- [ ] DETERMINISTIC. Same verdict every run. For flaky bugs, a pinned high reproduction rate
- [ ] FAST. Seconds, not minutes
- [ ] AGENT-RUNNABLE. You can run it unattended, or a human drives it only through the HITL script

If you catch yourself reading code to build a theory before this command exists, STOP. Jumping straight to a hypothesis is the exact failure this skill prevents. No red-capable command, no Phase 2.

## Phase 2: Reproduce and Minimise

Run the loop. Watch it go red.

Confirm:

- [ ] The loop produces the failure mode the USER described, not a different failure that happens to be nearby. Wrong bug means wrong fix
- [ ] The failure reproduces across multiple runs, or at a high enough rate to debug against
- [ ] You captured the exact symptom (error message, wrong output, slow timing) so later phases can verify the fix addresses it

### Minimise

Shrink the repro to the SMALLEST scenario that still goes red. Cut inputs, callers, config, data, and steps ONE AT A TIME, re-running the loop after each cut. Keep only what is load-bearing.

A minimal repro shrinks the hypothesis space in Phase 3 and becomes the clean regression test in Phase 5.

Done when removing any remaining element makes the loop go green.

Do not proceed until you have reproduced AND minimised.

## Phase 3: Hypothesise

Generate 3 to 5 RANKED hypotheses before testing any of them. Single-hypothesis generation anchors on the first plausible idea.

Each hypothesis must be FALSIFIABLE. State the prediction it makes:

> If X is the cause, then changing Y will make the bug disappear, or changing Z will make it worse.

If you cannot state the prediction, the hypothesis is a vibe. Discard or sharpen it.

SHOW THE RANKED LIST TO THE USER before testing. They often re-rank it instantly ("we just deployed a change to #3") or know which ones they already ruled out. Cheap checkpoint, big time saver. Do not block on it; proceed with your ranking if the user is away.

## Phase 4: Instrument

Each probe maps to a specific prediction from Phase 3. CHANGE ONE VARIABLE AT A TIME.

Tool preference:

1. Debugger or REPL inspection if the environment supports it. One breakpoint beats ten logs
2. Targeted logs at the boundaries that distinguish hypotheses
3. Never "log everything and grep"

TAG EVERY DEBUG LOG with a unique prefix, for example `[DEBUG-a4f2]`. Cleanup becomes a single grep. Untagged logs survive by accident; tagged logs die on schedule.

Performance branch: for regressions, logs are usually wrong. Establish a baseline measurement (timing harness, `performance.now()`, profiler, query plan), then bisect. Measure first, fix second.

## Phase 5: Fix and Regression Test

Fix at the SOURCE, not at the crash. The line that throws is where a bad value is used; trace that value back up the call chain to the first place it goes wrong, and fix it there. A guard at the crash line (`?? 0`, `?.`, a try/catch) hides the bad value from every other reader. Then add DEFENSE IN DEPTH: a check that rejects the bad value at the boundary where it entered (API input, parser, constructor), so the next path that carries it fails loud and early.

Write the regression test BEFORE the fix, but only if there is a CORRECT SEAM for it.

A correct seam is one where the test exercises the REAL bug pattern as it occurs at the call site. If the only available seam is too shallow (a single-caller test when the bug needs multiple callers, a unit test that cannot replicate the chain that triggered it), a regression test there gives false confidence.

IF NO CORRECT SEAM EXISTS, THAT IS ITSELF THE FINDING. Report it. The architecture is preventing the bug from being locked down. Carry it into Phase 6.

If a correct seam exists, follow the `tdd` loop:

1. Turn the minimised repro into a failing test at that seam
2. Watch it fail
3. Apply the fix
4. Watch it pass
5. Re-run the Phase 1 loop against the ORIGINAL, un-minimised scenario

## Phase 6: Cleanup and Post-Mortem

Required before declaring done:

- [ ] Original repro no longer reproduces (re-run the Phase 1 loop)
- [ ] Regression test passes, or the absence of a correct seam is documented
- [ ] All `[DEBUG-...]` instrumentation removed: `bash ~/.claude/skills/find-bug/scripts/debug-leftovers.sh` exits 0
- [ ] Throwaway harnesses removed, or moved to a clearly marked debug location
- [ ] The hypothesis that turned out correct is stated in the commit or PR message, so the next debugger learns

Then ask: WHAT WOULD HAVE PREVENTED THIS BUG?

If the answer is architectural (no good test seam, tangled callers, hidden coupling), recommend the structural change with the specifics, and reference `codebase-design` for the seam vocabulary. Make that recommendation AFTER the fix is in, not before. You have more information now than when you started.

## Delegation

This skill runs inside `bug-finder-agent`, which cannot spawn agents. A security bug: say so in the report and recommend `security-agent`. A performance bug in infrastructure: recommend `devops-agent`.

## Output Format

````markdown
## Bug Analysis

### Feedback Loop

Command: `[the one command]`
Verdict: red on the reported symptom, [N]ms, deterministic

### Minimised Repro

[the smallest scenario that still goes red]

### Hypotheses Considered

| #   | Hypothesis | Prediction | Verdict               |
| --- | ---------- | ---------- | --------------------- |
| 1   | ...        | ...        | Confirmed / Ruled out |

### Root Cause

[Why this happens. The confirmed hypothesis, stated plainly.]

### Location

- File: path/to/file.ts
- Line: 42
- Function: processUser

### Fix

```typescript
// Before (buggy) - the parser lets a missing email through, and the service crashes on it
const user = { name: body.name, email: body.email };

// After (fixed) - the boundary rejects it, so no later reader sees a bad value
if (typeof body.email !== "string" || body.email === "") throw new ValidationError("email is required");
const user = { name: body.name, email: body.email };
```

### Regression Test

Seam: [where the test lives, and why that seam is correct]
[or: No correct seam exists. [Why.] This is a finding in its own right.]

### What Would Have Prevented This

[Architectural or process answer. If architectural, name the seam that was missing.]

### Related Patterns

- [Other places in the codebase that might have the same issue]
````

Whatever the input (an error log, a stack trace, a user report), Phase 1 comes first. A stack trace is a clue, not a feedback loop.
