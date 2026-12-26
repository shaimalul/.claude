# Claude Code Configuration

A personal Claude Code setup installed at `~/.claude`: global standards, rules, skills, agents, hooks, a lint layer, tests, and evals. It is built on [mattpocock/skills](https://github.com/mattpocock/skills).

## Setup

Needs Git, Claude Code, Node 24 ([.nvmrc](.nvmrc) pins the version), and a `gh` login with the `repo` scope.

A new machine with no `~/.claude`:

```sh
git clone <repository-url> ~/.claude
cd ~/.claude && nvm install
bash scripts/setup.sh
```

A machine that already has a `~/.claude`: run `git init` in it (skip this when it is already a repository), point `origin` at this repository, `git fetch origin`, then `git checkout -t origin/main`. Git refuses when it would overwrite a file of yours: move that file away first. Then run `scripts/setup.sh`.

`setup.sh` does three things:

- Installs the lint hooks' packages (`npm ci --omit=dev`)
- Renders `settings.json` from [settings.template.json](settings.template.json) with `merge-settings.js`, replacing `__HOME__` with your home folder. If the file exists it asks: merge (default, keeps your own keys), overwrite, or skip
- Marks the hook `.sh` scripts executable

No token file is needed: the skills reach GitHub through `gh`, which keeps its token in the OS keychain. Never put a token in a file here or pass one as a command-line argument.

## How It Works

- `CLAUDE.md` and the rules with no `paths` load on every turn. The other rules load when a matching file is in play
- You run a command (a user-invocable skill). It loads into the chat and hands work to agents
- Each agent runs in its own context and loads the pattern skills listed in its `## Skills` section
- Bases and primitives hold shared text, so no skill repeats another
- Hooks are small scripts Claude Code runs around each tool call and turn. They check the work whether or not anyone remembers the rule

A personal skill, agent, or rule that should stay out of git takes the `p-` prefix (`skills/p-my-patterns/`, `agents/p-my-agent.md`, `rules/p-my-rules.md`).

## Changing a Rule

Run `/improve-claude "<the rule>"`. One rule can touch the standards, an agent, a skill, and a check; the command finds the one owner, turns the rule into a script when a script can check it, and points the other files at it. `config-edit-guard.js` asks you before any managed file is edited. A typo fix and `p-*` files need no command.

## Skills (65)

### Commands (29)

🔒 starts only when you type it; the rest can also start when your request matches.

| Command | What it does |
| --- | --- |
| `/plan-task` 🔒 | Plan a task that fits one session: domain docs, specialists, a grill, agreed seams, a goldfish review |
| `/plan-to-docs` 🔒 | The same planning, written as phase docs in the project's `ai_plans/` |
| `/plan-test` 🔒 | The same planning, aimed at tests: edge cases and failure modes |
| `/wayfinder` 🔒 | Chart a foggy effort as a map of decision tickets, then resolve one per session |
| `/implement-phase` 🔒 | Build one phase test-first, review it, run the quality gate, update later phases |
| `/build-feature` 🔒 | Build an approved plan with the specialist agents |
| `/quality-gate` | Tests, types, lint, build, plus security and architecture checks and predicted risks |
| `/review` | Review a branch or PR on two axes (standards, spec), audit changed tests, learn |
| `/review-test` | Audit test files for anti-patterns |
| `/fix-review` 🔒 | Fix every finding in a review report, test-first |
| `/resolve-pr` 🔒 | Answer a PR's review threads: plan, fix, reply, resolve |
| `/find-bug` | Build a loop that goes red on the bug, then find the root cause |
| `/viva` 🔒 | Get quizzed on your own diff before others review it |
| `/refactor` 🔒 | Restructure frontend code without changing what it does |
| `/remove-comments` 🔒 | Strip comments that say nothing |
| `/commit-all` 🔒 | Group changes into Conventional Commits |
| `/split-changes` 🔒 | Split a branch into branches by domain |
| `/merge-branches` 🔒 | Merge the reviewed domain branches back together |
| `/pr-description` | Write a PR description from the branch's commits |
| `/create-pr` 🔒 | Open a draft PR with `gh` after you confirm |
| `/consult` 🔒 | Ask one specialist agent |
| `/research` | Read primary sources in a background agent and write down the cited findings |
| `/prototype` | Build a throwaway prototype that answers one design question |
| `/message-writer` | Write a Slack message, comment, or email that sounds like you |
| `/html-report` | Write a report, recap, research answer, or diagram as an offline HTML page |
| `/map-project` | Map a repo, a plan, or a decision into an offline page designed with you, view by view |
| `/cook` 🔒 | Run a long visual build against reference images, round after round, while you are away |
| `/extract-learning` | Save a lesson from the session into the file that owns it |
| `/improve-claude` 🔒 | Change a rule across every config file it touches |

### Bases (3) and Primitives (7)

Loaded by other skills, never run directly.

- Bases: `plan-base` (the planning flow), `review-base` (review rules and routing), `text-writer-base` (human voice)
- Primitives: `grilling`, `domain-modeling`, `codebase-design`, `coherence`, `tdd`, `writing-for-agents`, `visual-loop`

### Pattern Libraries

Load when their topic comes up.

- Frontend: `react-component`, `useeffect-patterns`, `refactoring-patterns`, `typescript-types`, `design-system-patterns`, `styling-rtl`, `storybook-story`, `ui-taste`, `accessibility-patterns`, `interaction-design`
- Backend: `js-backend-patterns`, `api-design`, `database-patterns`, `npm-package-patterns`
- Infra: `docker-patterns`, `terraform-patterns`, `aws-eks-patterns`, `cicd-patterns`, `bash-patterns`
- AI: `llm-integration`, `prompt-engineering`
- Cross-cutting: `security-patterns`, `testing-patterns`, `architect`, `migration-patterns`, `no-comments`

## Agents (11)

| Agent | Role |
| --- | --- |
| `mastermind-agent` | Plans and builds features by delegating to the specialists |
| `frontend-agent` | React, TypeScript, components |
| `backend-agent` | Node.js, NestJS, APIs, databases |
| `ai-agent` | LLM integration, prompts, RAG |
| `devops-agent` | Docker, Terraform, Kubernetes, CI/CD |
| `security-agent` | OWASP, auth, secrets (advisory) |
| `architect-agent` | System design, ADRs (advisory) |
| `product-agent` | Product strategy, prioritization (advisory) |
| `ux-agent` | Accessibility, interaction patterns |
| `bug-finder-agent` | Root cause of a bug, flake, or slowdown |
| `pr-resolver-agent` | Answers and resolves PR review threads |

Agents keep notes in the project's `.claude/agent-memory/<agent>/`. Model tiers live in [rules/models.md](rules/models.md). An advisory agent cannot edit files, so it returns a `## Memory Notes` section for the caller to save.

## Rules (8)

| Rule | Loads | Covers |
| --- | --- | --- |
| `git-workflow` | Every turn | Commit and push allowed, `/commit-all` for grouped commits, branches, writes to shared systems |
| `performance` | Every turn | Context and compaction |
| `security` | Every turn | Secrets, what to do when a security issue turns up |
| `config-authoring` | Config files | Managed files, skill bases, agent Memory Protocol, Markdown style |
| `models` | Config files | Model tiers by alias, never a pinned version |
| `coding-style` | TS, JS, CSS, SCSS files | Three-layer architecture, naming, immutability, styling |
| `testing` | Test files and source files | TDD, boundary mocking, coverage |
| `python` | Python files | Virtualenv and version discipline |

## Hooks

Registered in [settings.template.json](settings.template.json). Node hooks run through `run-node.sh`, which finds the nvm Node because hooks start without nvm on PATH.

| Event | Script | What it does |
| --- | --- | --- |
| SessionStart | `session-start.js` | Runs `auto-update.js` and `ensure-mcp-servers.js`, then gives Claude the latest session note and the package manager |
| SessionEnd | `session-end.js` | Writes a session note file in `sessions/` |
| Stop | `stop-gate.js` | Keeps the turn going while an edited file breaks a rule, a test was removed, a "tests pass" claim has no test run after the last edit, new logic has no test change, or a dependency or tooling file changed that nobody asked for; lets go after 3 blocks in a row |
| Stop | `evaluate-session.js` | Suggests `/extract-learning` when the session scores past [config/continuous-learning.json](config/continuous-learning.json) |
| PreToolUse | `config-edit-guard.js` | Asks you before an edit to a managed config file |
| PreToolUse | `git-guardrails.js` | Blocks merges, deletes, and destructive git and infra commands (also inside scripts); asks before a history rewrite and the other shared writes. Both lists live in `git-workflow` |
| PreToolUse | `edit-content-guard.js` | Blocks a hand edit to a lockfile or a `package.json` dependency field, a secret written into a file, a malformed commit message, and Python outside a virtualenv; keeps each file's pre-edit text for the lint hooks |
| PreToolUse | `skill-gate.js` | Stops the first write of each kind of file until the skill that owns it is loaded, once per skill and session; [skill-routes.js](scripts/lib/skill-routes.js) holds the list |
| PostToolUse | `lint-on-edit.js` | Lints each file an edit wrote and hands the problems the edit added back to Claude |
| Stop, Notification, PreToolUse | `play-sound.sh` | Plays a system sound when a turn ends or Claude needs you (macOS) |

The three guards fail closed: a payload they cannot read, a crash, or a missing Node denies the tool call. A session in `bypassPermissions` or `dontAsk` mode is your choice to work without prompts, so there a guarded write runs with no prompt, while the blocks still hold ([scripts/lib/ask-gate.js](scripts/lib/ask-gate.js)).

`auto-update.js` runs only on `main`, at most every 12 hours: it fetches `origin/main`, fast-forwards (stashing local changes), and re-renders `settings.json` when the template changed.

## Rule Enforcement

Rules a script can check live in scripts, not in prose: Deterministic First in `CLAUDE.md` owns the principle, and every stage below keeps the checks running. [scripts/lint/](scripts/lint/) holds an ESLint setup with its own plugin, `eslint-plugin-react-hooks`, and `eslint-plugin-jsx-a11y-x` (the eslint-community fork that supports ESLint 10; [a11y.js](scripts/lint/a11y.js)): the coding, TypeScript, React, accessibility, design-system, backend, security, LLM, layer, and test rules. Each [plugin rule](scripts/lint/plugin/rules/) is one file that loads itself and declares where it runs (`meta.scope`); built-in rules and limits are set in [config.js](scripts/lint/config.js) and [limits.js](scripts/lint/limits.js). Exceptions are built in by file pattern (framework files may default-export, tests may cast); inline `eslint-disable` comments are ignored. [file-rules/](scripts/lint/file-rules/) checks CSS and SCSS (also inside styled-components), Dockerfiles, GitHub workflows, Terraform, Kubernetes manifests, a published `package.json`, bash scripts, and Python; [md-rules.js](scripts/lint/md-rules.js) checks the Markdown agents read. At the end of the turn, the project's own ESLint, `tsc`, ruff, and ShellCheck run too, when the project has them ([project-linters.js](scripts/lint/project-linters.js)).

Shell commands go through [command-rules.js](scripts/lib/command-rules.js) and [npm-registry.js](scripts/lib/npm-registry.js) in `edit-content-guard.js`: Python only inside a virtualenv, no credential captured into a shell variable, Conventional Commits messages, the registry token passed on npm commands that reach the private scope, and no `npm publish` while an emitted `.d.ts` names an undeclared module ([dts-deps.js](scripts/lint/dts-deps.js), also runnable by hand).

A check reports only what an edit added: each file is compared with its text before the session first edited it. `lint-on-edit.js` reports after each edit; `stop-gate.js` re-checks at the end of the turn, together with the project's own ESLint and `tsc` on the changed lines; the three run side by side, and the session's first TypeScript edit starts `tsc` in the background so its incremental run is warm by then ([tsc-warm-up.js](scripts/lint/tsc-warm-up.js)). Both start the linter in a worker process only when the call wrote a lintable file; without `node_modules` they tell you to run `npm --prefix ~/.claude ci --omit=dev` and let the agent go on. Run the same checks by hand or in a project's CI:

```sh
npm --prefix ~/.claude run lint -- src            # every problem under a path
node ~/.claude/scripts/lint/cli.js --changed=main # problems the branch added since main
```

`/review` runs the same checks first as a deterministic reviewer ([lint-findings.js](skills/review/scripts/lint-findings.js)), and CI lints what each PR to this repo changes. `validate-examples.test.js` runs the Good CSS, Dockerfile, and Terraform examples in the skills through the same file rules, so a skill cannot teach what the hooks reject. Each skill's daily-task fixtures ([fixtures/](scripts/lint/tests/fixtures/)) prove its rules: a realistic bad file raises them through the whole lint, and its fixed twin comes out clean. Text a skill governs but the lint does not own (a Slack message, a PR body) has a checker script the skill runs on the draft, such as [check-text.js](skills/text-writer-base/scripts/check-text.js). Workflow skills run their fixed steps and their done-when checks as scripts too: [run-checks.js](skills/quality-gate/scripts/run-checks.js) (Post-Implementation Verification with failure IDs), `/review`'s [check-review-run.js](skills/review/scripts/check-review-run.js) and [collect-findings.js](skills/review/scripts/collect-findings.js), `/plan-to-docs`'s [check-plan.js](skills/plan-to-docs/scripts/check-plan.js), `/implement-phase`'s [start-phase.js](skills/implement-phase/scripts/start-phase.js), `/commit-all`'s [check-plan.js](skills/commit-all/scripts/check-plan.js), and `domain-modeling`'s [check-domain-docs.js](skills/domain-modeling/scripts/check-domain-docs.js). [scripts/lint/rule-ledger.json](scripts/lint/rule-ledger.json) lists every hard rule (NEVER, MUST, ALWAYS) left in the prose and what enforces it: a check, or `judgment` when no script can. A new hard rule fails `npm test` until it is listed there.


## Tests and Evals

```sh
npm test               # every suite below
npm run test:hooks     # hook scripts
npm run test:lib       # shared modules
npm run test:lint      # the lint rules and their exceptions
npm run lint           # lint files with the enforced rules (scripts/lint/cli.js)
npm run validate       # config integrity, including this README against the files
npm run eval           # Promptfoo evals through OpenRouter (needs OPENROUTER_API_KEY)
npm run eval:watch     # the same, re-run on change
npm run eval:view      # browse eval results
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs `npm test` and lints what a PR changed, both blocking. The evals run when an `OPENROUTER_API_KEY` secret exists and only report. Single samples are noisy, so failed cases run once more and a case passes when either run passed it ([evals/check-pass-rate.js](evals/check-pass-rate.js)).

## Layout

| Path | Holds |
| --- | --- |
| `CLAUDE.md` | The global standards |
| `rules/` | The 8 rule files |
| `skills/` | The 65 skills, each a folder with `SKILL.md` |
| `agents/` | The 11 agents |
| `tools/` | Apps a skill runs: `project-map`, the scanners and page viewer behind `/map-project` |
| `settings.template.json` | Hook registrations and defaults, with `__HOME__` placeholders |
| `scripts/` | `setup.sh`, `merge-settings.js`, plus `hooks/`, `lib/`, `lint/`, and `tests/` |
| `evals/` | Promptfoo config, prompt, and the CI pass-rate check |
| `config/` | Learning thresholds for `evaluate-session.js` |
| `.github/` | CI workflow |
| `package.json` | npm scripts, the ESLint dependencies of the lint hooks, and promptfoo |
| `package-lock.json` | Locked dependency tree |
| `.env.example` | The one key the evals need, to copy into `.env` |
| `.nvmrc` | Pinned Node version |
| `.gitignore` | Machine-local files kept out of git |
| `README.md` | This file |

Gitignored, machine-local: `settings.json`, `cache/`, `sessions/`, `review-assets/`, `node_modules/`, `evals/results.json`, `evals/retry.json`, `.promptfoo/`, `.env`, `.last-update-check`, `.settings-template-keys.json`.
