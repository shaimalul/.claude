---
name: map-project
description: "Maps a repo, one domain of a repo, an ai_plans plan, or a decision doc into one offline page shaped for its reader: the agent grills the user, sketches the page, and builds it from views (an answer, a comparison matrix, steps, a table, a layer diagram, a grid of findings, call paths, a sequence diagram, a code map). Use when the user asks to map, visualize, or explain a codebase, a backend flow, a plan, or a decision, or wants a page to show a system to stakeholders."
argument-hint: "<repo path, plan folder, or decision doc> [goal]"
---

# Map a project

`$PM` is `~/.claude/tools/project-map`, the code this skill runs. A map is a RECIPE (`recipe.json`) the agent writes, read by a scanner and turned into one page by `node $PM/scripts/map.ts`. The scanners supply the facts; the recipe supplies the meaning and the PAGE: which tabs, and which views in each. No two projects get the same page by default: the page is designed with the user for the question this content answers. Everything the page shows is checked: links point at real items, every code snippet matches its file at its lines, and every text fits its word cap.

Before the first map on a machine, run `npm ci` and `npm run viewer` in `$PM` once. The CBM scanner also needs `codebase-memory-mcp` on PATH, or `PM_CBM` set to its command.

## Steps

1. GRILL THE GOAL. Load `grilling` and run its rounds. Round one: the one to three questions the page must answer, in the reader's words ("which option, and what does each repo still need?"), who reads it and for how long (a round table, a new hire, a tech lead deciding), the scope, and what to leave out. Done when goal, audience, source, and scope are written in the recipe's `meta`
2. SCAN. Pick the adapter from Scanners, write a recipe with `scan` and `meta` only, and run `node $PM/scripts/map.ts <dir>/recipe.json --facts`. Read the kinds and folders it prints. Done when you can name the folders each layer will come from
3. SKETCH THE PAGE. Pick a view for each question by its shape, from [views.md](references/views.md). Show the user two or three page sketches in one `grilling` round, the recommended one first, each a few lines of tabs and views with what it makes easy:

   ```text
   Decision: answer, matrix (needs x options), steps
   Repos:    table (vitest, vite, criticals, fix)
   Findings: findings
   ```

   Done when the user picked a sketch or changed one, and the page goes in the recipe's `page`
4. WRITE THE RECIPE per [recipe.md](references/recipe.md): layers in the order a request travels, each with a plain `what` and a `unit` in the reader's words; groups a reader thinks in; flows for the stories the goal names; findings you verified, with their items. Write short: the build caps the lead, points, notes, findings, and steps (`$PM/src/core/brevity.ts`). Evidence that does not fit goes in an item's `sections`, shown when the item is opened. Done when every view's data exists in the recipe
5. BUILD. Run `node $PM/scripts/map.ts <dir>/recipe.json`. It prints each tab with its views and writes `maps/<name>.html` in the current folder. Done when it prints no `ERROR` line; a `warn` about an empty layer means a match rule caught nothing, so fix the rule
6. LOOK AT IT. Load `ui-taste` and `interaction-design`. Screenshot every tab at 1440 and 1680 wide, and judge them with fresh-context critics per `visual-loop` step 4, never with your own eye alone. Check each view against Checks; fix the recipe, or the viewer when a view breaks a rule for every map, and build again. Done when every check passes after the last build and the critics' median finds nothing above minor
7. HAND OVER AND ITERATE. Give the page's path, one line per tab, and what the map leaves out (Scanners lists each scanner's blind spots). Then ask, in one `grilling` round, which view helps most and which least, and rebuild from the answers. Done when the user says the page answers the goal

## Scanners

| Adapter | Reads | Use for | Blind spots |
| --- | --- | --- | --- |
| `python` | Python AST: functions, classes, calls through `self`, attribute and parameter types, f-string URLs from settings | Python services | Calls made through `getattr` or dicts of functions |
| `cbm` | codebase-memory-mcp's graph, 60+ languages | TypeScript, JavaScript, Go, Java | Ruby: it misses methods after Swagger blocks. A call it only matched by name (confidence about 0.55) is dropped |
| `plan` | An `ai_plans` folder: the README's Phase Index and Decisions Locked, each phase's Seams Under Test and Files to Add or Edit | Plans | Anything outside those tables |
| `none` | Nothing: the recipe's `extra` items and links | Decisions, designs, anything from a doc | Only what you write |

A big repo: give `cbm` the args `--from=<file regex>` (where the domain starts), `--depth=<steps>` (how many calls out), and `--skip=<file regex>` (tests, config), and set `prune` in the recipe. It then reads one domain in seconds instead of the whole repo for an hour.

## The page

- The question picks the view, never the data or a habit. Two maps whose readers ask different questions get different pages: a decision opens on its comparison, a review on where it hurts, an onboarding page on one picture and one call traced
- The first tab answers the goal near the top; each further tab is one deep dive (views.md Tabs). Two small views that belong together sit side by side with `half`
- Each view's heading states its takeaway ("19 of 24 repos need a fix"); a view computes one, and `title` overrides it with one you checked
- Color carries meaning, never decoration: amber is the one accent (the key fact, the pick, the step in progress, the selection), tomato red a risk, blue a link and nothing else
- Pick each view by How to choose in [views.md](references/views.md): code to dive into gets the React Flow `map`, a request between systems a `flow`, a process among people or teams a `storyline`, many similar items a `spread` and `crosstab` before their table
- A recipe with no `page` gets the automatic layout (`$PM/src/core/page.ts`): a first look only, never the page you hand over

## Checks

On the built page, at full width:

- The first screen of the first tab answers the goal; nothing there needs a scroll to make sense
- Every heading states a finding, and every count uses the content's own nouns, never "items" or "boxes"
- Each view does what [views.md](references/views.md) says it does: a click opens what it names, Esc clears, a hover lights only where the view says
- No tab repeats what another tab already shows
- Clickable things look clickable and nothing else does (`interaction-design` Pages that explain a system): a card with a chevron, or a name in link color
- Each view is its own section with a visible edge; the content is centered and an open panel pushes it, never covers it
- No URL, file path, or code in a heading, the lead, a key point, a step, or a finding's action; the build rejects them (`$PM/src/core/brevity.ts`)
- Search (⌘K) finds an item by name and opens it where items open

`npm run e2e` in `$PM` runs the viewer's checks on the example maps.
