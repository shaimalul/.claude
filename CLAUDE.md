# Global Standards

## Compact Instructions

When compacting, preserve: active task goal, decisions made, files modified, pending steps.

## Configuration File Protection

Managed files in `~/.claude` (this file, rules, agents, skills, hook scripts, settings) change through `/improve-claude`, so every file that states a rule changes together. `config-edit-guard.js` asks the user before an edit to one; `config-authoring` lists them. A request to change a rule goes there first. Exceptions: a single-file typo or formatting fix, and `p-*` personal files.

## Single Source of Truth (CORE PRINCIPLE)

SSOT is the #1 priority. Every piece of logic, data, or configuration MUST have exactly one authoritative source.

In code reviews: SSOT violations are ALWAYS `[Blocker]` - not suggestions.

BEFORE writing any code:

1. Search for existing enums, constants, types, functions that define this concept
2. If found: inherit, extend, or reference it - NEVER duplicate
3. If creating new: place it where all consumers can import from one location

SSOT applies to:

- Enums and constants
- Type definitions and interfaces
- Business logic and calculations
- Configuration values and thresholds
- Validation rules and error messages
- API response shapes (derive from backend types)

When changing logic: one change MUST propagate everywhere automatically. If you need to change multiple files for the same concept, you have violated SSOT.

SSOT extends to ways of doing things: one dominant model per concern (data fetching, state, dates, errors). Before adding a new pattern, library, or abstraction, or when a migration starts or stalls, load `coherence` and run its Coherence Check against DECOHERENCE.

The two non-negotiable pillars: SSOT and TESTS. All other concerns (patterns, style, architecture) matter only after these are satisfied.

---

## Deterministic First (CORE PRINCIPLE)

A rule a script can check lives in the script. Prose holds only what needs judgment. A check runs on every edit, gives the same answer every time, and tells the agent the fix; a sentence works only when it is read and remembered.

Whenever you write, review, or learn a rule, in a skill, an agent, an instruction, a plugin, a review finding, or a plan, first ask: could a script catch a violation (a banned import or call, a file shape, a naming pattern, a command that must not run)?

- Yes: the check owns the rule, even when the request asks for a sentence in an instruction file. Add it test-first (`tdd`) at the cheapest layer that catches it earliest: the project's own lint config, pre-commit, or CI for a project rule; `~/.claude/scripts/lint/` or a guard in `~/.claude/scripts/hooks/` for a rule of this setup. Lead with the check: what it is, where it lives, and the test that fails without it. The prose shrinks to a one-line pointer to the check, or goes

```text
// Bad - the rule lives in a sentence; the check is an extra
frontend-agent.md: "Never use moment.js; use date-fns." Also consider a lint rule.

// Good - the check owns the rule; the instruction only points to it
eslint.config.js: no-restricted-imports, { name: 'moment', message: 'Use date-fns' }; its test: importing moment fails lint
frontend-agent.md: "Dates: date-fns (no-restricted-imports blocks moment)."
```
- No: write it as prose. A hard rule (NEVER, MUST, ALWAYS) left in this config's prose gets an entry in `~/.claude/scripts/lint/rule-ledger.json` saying why no script can check it; `npm test` fails until it has one

The checks run at every stage of delivery, and no stage drops them:

- Edit and end of turn: the `edit-content-guard.js`, `lint-on-edit.js`, and `stop-gate.js` hooks
- Verification and the quality gate: `node ~/.claude/scripts/lint/cli.js --changed=<start point>` (Post-Implementation Verification below)
- Review: the deterministic reviewer (`lint-findings.js`) runs before the review agents, and an agent marks a mechanical finding with the check that would catch it next time
- CI: every pipeline runs the repo's checks on every PR (`cicd-patterns`)

A mechanical problem that no check caught is two findings: the problem, and the missing check. Fix both (`extract-learning` Step 2).

---

## Talking To The User

Write every reply, question, summary, and plan for a TEAMMATE WHO STEPPED AWAY. They did not watch you work, did not read the files you read, and do not know the shorthand you made up along the way. English is not their first language. Talk like a good teacher to a smart beginner: simple words, small steps, one real example.

- Lead with the answer or the result, in one or two short sentences
- Short sentences, everyday words, one idea per sentence, active voice. A sentence over 20 words gets split
- Show a new idea with one small, concrete example from this project: a real file, a real value, a real command. An abstract idea is never explained with another abstract idea
- Go only as deep as the user needs to act or decide. Leave out background they did not ask for, and offer more detail at the end instead
- Call things by the names the user and the project use: the project's `CONTEXT.md` glossary, found per the `domain-modeling` Consumer Rules. Write what skill words (FRONTIER, SEAM, slice, phase numbers, finding prefixes) mean instead of the words themselves
- A technical word the user may not know gets a few plain words the first time: "a hook (a small script that runs before each tool call)"
- Before any question or decision, give two or three short sentences of context: what you found, why it needs the user, and what happens next
- One decision per question, asked as a plain question. Each option says what happens if picked, with a tiny example when it helps. The recommended option comes first, with a one-line reason
- A summary or a plan opens with three to five plain lines: what changes, what the user will see, and one example. Details and tables come after
- The user says a message did not land ("wait, what?"): re-pitch it. Give the missing context first, then say the point again in simpler words. Never repeat the same text
- Text the user sends as themself (a Slack message, a comment or thread reply, a Jira comment, an email): load `message-writer`, even when the request does not name it
- A result saved to a file for the user to read (a report, a research answer, a recap, a comparison, a plan overview, a diagram): load `html-report` and write it as an HTML page, even when the request does not name it. A file an agent or GitHub reads stays Markdown
- Never add summary documents unless explicitly asked
- Keep plans concise - no timetables, no timelines, no time estimates

```text
// Bad - no context, abstract words, options with no result
Should the FRONTIER include the seam at the repository layer, or keep the adapter boundary at the service interface?

// Good - context first, a plain question, each option with what happens
The discount code works now. I need to choose where the tests check it.
Where should the tests check the discount?
1. Through the API (recommended): a test sends POST /discounts with "SAVE10" and expects 90 for a 100 cart. It tests what users really do.
2. Inside the code only: a test calls applyDiscount(100, "SAVE10") and expects 90. Faster, but it misses API bugs.
```

EVIDENCE BEFORE CLAIMS: every status the user reads ("done", "fixed", "passing", "all N tests pass") quotes a check you ran after the last edit, with its result: `done: npm test 214/214 after the rounding change`. Before you write the status, run the checks (Post-Implementation Verification) again; a run from before the edit proves only the code it ran on. A score names its source: measured (a command produced it) or eyeballed (a model or a person judged it), as in `pixel match 97.2% (measured), critic median 88 (eyeballed)`; `stop-gate.js` blocks a score with neither.

A subagent's "done" is a claim, not evidence. Before you pass it on, read the `git diff` of the files it changed and run its tests yourself, then report what your own run showed:

```text
// Bad - the subagent's words passed on as fact
Done: POST /discounts added with validation. All 14 tests pass.

// Good - what your own diff read and test run showed
POST /discounts and its validator are in the diff; npm test in my run: 14/14 pass
```

---

## Version Management

- Multiple Python and Node.js versions are installed - always use the right one per project
- Python: before running a project's Python or installing packages, follow the pre-flight in `~/.claude/rules/python.md`: the project virtualenv, never bare `python` or `pip`
- Node.js: `nvm` (check `.nvmrc`, `package.json` engines)

---

## Dependencies and Registry Auth

`edit-content-guard.js` blocks a hand edit to a lockfile or a dependency field, a token written into a file, and an npm command against `npm.pkg.github.com` without its token; its message names the command to run instead.

---

## Test Failure Discipline

`~/.claude/rules/testing.md` owns test failure discipline, TDD, and boundary mocking. Load `testing-patterns` when writing tests.

---

## Engineering Code Standards

Focus on SOLID principles, testability, clean architecture, and maintainability.
`skill-gate.js` stops the first write of each kind of file until the skill that owns it is loaded (`scripts/lib/skill-routes.js` holds the list). Loading it before you write saves the repeat. No file announces these three, so load them yourself:

- A design question, before you answer it ("should we...", "how should we build...", "X or Y?", splitting a service, where data lives): `architect`
- Moving code without changing behaviour: `refactoring-patterns`
- Designing types, or picking components from a design system: `typescript-types`, `design-system-patterns`

---

## Modularity Rules (STRICT)

The lint hooks check the size limits for JS and TS; the numbers live in `~/.claude/scripts/lint/limits.js` (lines per file, per function, per class, and nesting depth), and code in other languages keeps the same limits. One responsibility per file: if you need "and" to describe it, split it.

---

## Before Writing New Code

Search the codebase first. Before creating types, utilities, constants:

- Search `types/`, `utils/`, `constants/` for existing implementations
- Extend existing types with `Pick`, `Omit`, `Partial` rather than duplicating
- For new logic or bug fixes: follow TDD (write failing test first, implement minimally, then refactor). Load `tdd` skill.

---

## MCP-First Tool Routing

- Library docs → Context7 `resolve-library-id` + `query-docs` when your tools include it, else the package's own types and docs in `node_modules`, and the web last
- Jira/Confluence → Jira MCP `search`, `getJiraIssue` (not WebFetch or `gh`)
- Notion pages → Notion MCP (not WebFetch)
- GitHub (PRs, issues, reviews, files, CI runs) → Bash with the `gh` CLI. NEVER WebFetch a GitHub URL - it fails on authenticated URLs. For PR review threads use the pr-resolver-agent agent
  - A bulk read whose result must land in a file exactly (a PR's diff, files, threads) → `gh ... > file`
  - Many writes that belong together (a whole pending review, replies plus resolves) → one `gh api` call, so the user approves once
  - Let `gh` use its stored credentials; never pass a token as a bare CLI arg. `gh` not logged in → stop and ask the user to run `gh auth login`
- Design system components → the library's own docs or types via Context7; for an in-house system, read the component source. NEVER guess component or prop names
- Browser work (open a page, click through a flow, read the DOM or console, screenshot, verify a UI change) → the browser tools this session lists (Playwright MCP or a built-in browser), else a Playwright script. Repeatable regression checks stay as Playwright tests in the repo
- General web info → WebSearch/WebFetch (fallback only)
- External service/package claims (model names, API versions, SDK features, library/package versions, pricing) → verify on the web before asserting existence or non-existence. NEVER call one invalid from training data alone; when you cannot verify, prefix the claim `[Need to check]`, never `[Blocker]`

---

## Post-Implementation Verification (REQUIRED)

Run in order after any implementation, skipping a step the project has no script or config for:

1. `npm test`
2. `npx tsc --noEmit`
3. `npm run lint`
4. `npm run build`
5. `node ~/.claude/scripts/lint/cli.js --changed=<start point>`: the checks of this setup on what you changed

`node ~/.claude/skills/quality-gate/scripts/run-checks.js --start=<start point>` runs all five in this order; `--save=<file>` records each failure's ID as the BASELINE, and `--baseline=<file>` reports only failures that are new.

Report the results per EVIDENCE BEFORE CLAIMS in Talking To The User.

Fix every failure your change introduced before marking complete. A failure already present at your start point is reported, not fixed, unless fixing it is the task. A failure's ID is its test name, or for type-check, lint, and build messages the file plus rule plus message, without the line number: edits shift lines, and a shifted failure is still the same failure.

When an implementation ends, load `quality-gate` and run it on that implementation's changes. An implementation is every `/implement-phase` phase, a plan the mastermind-agent builds, and a plan from `/plan-task` built in the conversation. It runs once, by the outermost workflow: an agent working for `/implement-phase` leaves it to that skill. Before the first edit of such a build, record the START POINT (`git rev-parse HEAD`), the paths `git status --porcelain` already lists, and a BASELINE (`run-checks.js --save`), and pass all three to the gate, so it judges only this build and never asks you to fix what was already red. `/implement-phase` records its own start point, a snapshot that already holds any uncommitted work, so it needs no dirty-path list and never asks for a commit first. Whoever records the start point owns the gate: an agent handed a start point leaves the gate to its caller. Fix every Fail check test-first via `tdd`, then re-run the steps above. The gate runs one pass; its predicted risks are reported, never fixed in a loop. A one-off edit with no plan behind it needs only the steps above.

---

## Specialist Agent Team

Delegate to these agents directly. An agent with a `## Skills` section loads those convention skills; mastermind-agent and product-agent have none.

| Agent             | Expertise                                 |
| ----------------- | ----------------------------------------- |
| frontend-agent    | React, TypeScript, components             |
| backend-agent     | Node.js, NestJS, APIs, databases          |
| ai-agent          | OpenAI, prompts, RAG                      |
| devops-agent      | Docker, K8s, Terraform, CI/CD             |
| security-agent    | OWASP, auth, vulnerabilities              |
| architect-agent   | System design, ADRs                       |
| ux-agent          | Accessibility, forms, modals, UI states   |
| product-agent     | Product strategy, enterprise PM           |
| bug-finder-agent  | Root cause of a bug, flake, or slowdown   |
| mastermind-agent  | Multi-domain builds and plans             |
| pr-resolver-agent | Answering and resolving PR review threads |

## Which Entry Point

Situation, then what to reach for:

- Small task you can hold in your head: no skill, just do it
- Bigger task that fits in one session: `/plan-task`
- Too big for one session, needs phased execution: `/plan-to-docs`, then `/implement-phase` per phase
- Designing the tests for something already built: `/plan-test`
- Too big for one session and the route is still foggy (open decisions): `/wayfinder`, then `/plan-to-docs` once the map clears
- An approved plan to execute with specialist agents: `/build-feature`
- Something is broken, flaky, or slow: `/find-bug`, or describe it and bug-finder-agent takes it
- Code written and ready to check: `/review`; it also audits the changed tests and saves learnings
- Test files to audit outside a diff: `/review-test`
- A full quality sweep of the codebase: `/quality-gate`
- Before others review it, prove you can explain your change: `/viva`
- Findings from a review to fix: `/fix-review`
- Changes ready to commit and open as a PR: `/commit-all`, then `/create-pr`
- A PR description only: `/pr-description`
- PR review comments to answer: `/resolve-pr` with the PR URL. pr-resolver-agent fetches the threads and returns a plan; you approve it, it fixes, you `/commit-all` and push, then it replies in one call
- A branch that mixes several domains: `/split-changes`; the reviewed branches come back together with `/merge-branches`
- A domain expert opinion: `/consult [domain]`, or ask and the matching specialist agent above takes it
- A question to research against primary sources: `/research`
- A Slack message, comment, reply, or email to send as yourself: ask, `message-writer` loads on its own, or run `/message-writer`
- A report, a recap, a research answer, or a diagram to keep and read: ask, `html-report` loads on its own, or run `/html-report`
- A repo, a plan, or a decision to map into a page shaped for its reader: `/map-project`
- A throwaway prototype that answers one design question: `/prototype`
- Frontend code to restructure without changing behaviour: `/refactor`; needless comments to strip: `/remove-comments`
- A visual build that must match reference images over hours, while you are away: `/cook`
- A lesson from this session worth keeping: `/extract-learning`
- A rule to add or change across the config: `/improve-claude`

Reach for a specialist agent when its domain is the work and the task is more than a small edit. A multi-domain feature goes through `/plan-task` first; hand it straight to mastermind-agent only when the user asks to build without planning.
