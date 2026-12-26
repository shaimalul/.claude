# Rule Routing

Where an instruction lands. Phases 1 to 4 of [SKILL.md](SKILL.md) consult this file. It maps a TOPIC to its owning files; it deliberately does not list section names or file counts, which are read from the files themselves (`grep '^#' <file>`, `ls`) so they cannot go stale here. Rule files live in `rules/<name>.md`.

## Category Detection

Match the instruction's keywords to a category. If two categories match, the rule lives in the more specific owner and the broader file points to it. If none match, it is General.

| Category     | Keywords                                                                                        | Owning files                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| TypeScript   | type, interface, enum, any, unknown, casting, generic                                           | `coding-style`, `typescript-types`                                                                     |
| Frontend     | react, component, hook, useState, jsx, tsx, prop                                                | `coding-style`, `frontend-agent`, `react-component`                                                    |
| Backend      | express, nestjs, controller, service, repository, api, http                                     | `coding-style`, `backend-agent`, `js-backend-patterns`                                                 |
| Security     | auth, jwt, password, injection, xss, csrf, owasp                                                | `security` (secrets, the response), `security-agent`, `security-patterns` (everything else)            |
| DevOps       | docker, kubernetes, terraform, ci, cd, pipeline                                                 | `devops-agent`, the matching `*-patterns` skill                                                        |
| Architecture | architecture, design, pattern, ADR, scalability, module, seam, coherence, decoherence, paradigm | `architect-agent`, `architect`, `codebase-design`, `coherence`; the three-layer rule in `coding-style` |
| AI           | llm, prompt, embedding, rag, openai, anthropic                                                  | `ai-agent`, `llm-integration`, `prompt-engineering`                                                    |
| Testing      | test, jest, vitest, mock, spec, coverage                                                        | `testing`, `testing-patterns`, `tdd`                                                                   |
| Python       | python, pip, poetry, uv, virtualenv, pytest, pyenv                                              | `python`                                                                                               |
| Review       | review, finding, blocker, smell, review comment                                                 | `review-base`, `review-test` for test findings                                                         |
| Planning     | plan, phase, slice, grill, done when, frontier                                                  | `plan-base`, the matching `plan-*` skill, `implement-phase`                                            |
| Debugging    | bug, root cause, flaky, regression, slow, repro                                                 | `find-bug`, `bug-finder-agent`                                                                         |
| UX           | accessibility, wcag, aria, keyboard, focus, modal, form, loading state                          | `ux-agent`, `accessibility-patterns`, `interaction-design`                                             |
| Product      | prd, mvp, roadmap, prioritize, metric                                                           | `product-agent`                                                                                        |
| Styling      | css, scss, style, rtl, color, token                                                             | `styling-rtl` (tokens, spacing, RTL), `design-system-patterns` (components and props)                  |
| Git          | git, commit, branch, merge, pr, push                                                            | `git-workflow`, `commit-all`, `pr-description`, `create-pr`                                            |
| Performance  | context, cost, compaction, token budget                                                         | `performance`                                                                                          |
| Models       | model, opus, sonnet, haiku, tier, effort                                                        | `models`                                                                                               |
| Agents       | agent, subagent, orchestration, delegate, memory                                                | `config-authoring` Memory Protocol, the affected `agents/*.md`                                   |
| Facts        | verify, external claim, package version, api version                                            | `CLAUDE.md` MCP-First Tool Routing                                                              |
| Config       | managed file, base, primitive, markdown style, config edit                                      | `config-authoring`                                                                                     |
| Writing      | skill authoring, description, pointer, prune, steering file                                     | `writing-for-agents`                                                                                   |
| Human text   | message, slack, comment, reply, email, tone, wording, sounds like AI                            | `text-writer-base`, and `CLAUDE.md` Talking To The User for replies to the user                 |
| Reports      | report, recap, html page, figure, diagram, canvas, system map, motion, template                 | `html-report` (report pages, figures, the template); every other page is `ui-taste`                   |
| Scripts      | hook, lifecycle, session, automation, startup                                                   | `scripts/hooks/`, `scripts/lib/` (describe the behaviour change; code goes through TDD)                |
| General      | none of the above                                                                               | `CLAUDE.md`, plus every agent the rule affects                                                  |

A `--category=<name>` flag in the arguments overrides detection.

## Rule Files

| Rule topic                                             | File               | Loads                   |
| ------------------------------------------------------ | ------------------ | ----------------------- |
| SSOT, modularity, verification, routing, talking       | `CLAUDE.md` | Every turn              |
| Commits, branches, pushes, GitHub writes               | `git-workflow`     | Every turn              |
| Secrets, response to a security issue                  | `security`         | Every turn              |
| Context and compaction                                 | `performance`      | Every turn              |
| Immutability, naming, exports, file layout, styling    | `coding-style`     | TS, JS, CSS, SCSS files |
| Test coverage, TDD, mocking                            | `testing`          | Test and source files   |
| Python tooling and style                               | `python`           | Python files            |
| Managed config, bases and primitives, memory, Markdown | `config-authoring` | Config files            |
| Model tiers                                            | `models`           | Config files            |

A rule every task needs goes in an every-turn file. Anything narrower goes in a path-scoped file or a skill, so it costs no context on turns that do not need it.

## Propagation Targets

After the owning file changes, these consumers may carry a checklist or example of the same rule. Update them to POINT at the owner, never to restate it:

| Rule kind                     | Also check                                                                                                              |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Code style                    | `quality-gate` Code Standards section, `frontend-agent` Code Quality section (both point, never restate)                |
| Security                      | `quality-gate` Security section                                                                                         |
| Testing                       | `review-test`, `testing-patterns`                                                                                       |
| Review-worthy judgement call  | `review-base` AGENT-BRIEF.md Review Focus Areas by Agent                                                                               |
| New skill, agent, hook, file  | `README.md` (catalog tables and counts) and `models` if it is an agent or skill                                         |
| New, renamed, removed command | The Which Entry Point router in `CLAUDE.md` (DOC-10 checks it)                                                   |
| New, renamed, removed agent   | Specialist Agent Team in `CLAUDE.md`, `models`, `mastermind-agent`'s team table |
