# project-map

Maps a repo, one domain of a repo, a plan, or a decision into one interactive page you can open offline and send to anyone. No two pages share a template: the agent asks what the reader needs to know, sketches a page with the user, and builds it from views:

- An answer in two sentences, a comparison matrix, steps left to right, a table of items and their facts
- A grid of areas by layers with marks where findings point, a top-to-bottom layer diagram, a pipeline
- Findings one line each, opened on a click; a story as a sequence diagram
- Call paths as a table when they run straight, and a React Flow map only when they branch

`skills/map-project/references/views.md` lists every view and the question it answers. The build caps every text on the page, so a page reads at a glance. A recipe without a page gets an automatic layout for a first look.

Built with React 19, React Flow 13 (the map view only), Mantine 9, CodeMirror 6, and Tabler icons, in a dark theme that shares its colors and fonts with the `html-report` pages.

## Install

Part of the `~/.claude` setup: the skill is `~/.claude/skills/map-project`, and this folder is the code it runs. Run `/map-project <path>`, or ask to map a repo, a plan, or a decision. Once per machine:

```bash
cd ~/.claude/tools/project-map
npm ci
npm run viewer
```

The `cbm` scanner needs [codebase-memory-mcp](https://github.com/DeusData/codebase-memory-mcp) on PATH, or `PM_CBM` set to its command. The `python` scanner needs Python 3.

## Use

```bash
node scripts/map.ts <dir>/recipe.json --facts   # what the scanner found, before writing layers
node scripts/map.ts <dir>/recipe.json           # validate, then write <dir>/map.json and maps/<name>.html
```

The skill walks through it: grill the goal, scan, sketch the page, write the recipe, build, look, iterate. Its `references/recipe.md` explains every part of a recipe, `references/views.md` every view, and `examples/queue-decision/` here is a small working recipe.

## Develop

| Command | Does |
| --- | --- |
| `npm run dev` | The viewer on port 5290; `/?map=<example>` opens an example's `map.json` |
| `npm test` | Unit tests of the composer, validator, layout, scanners, and view rules |
| `npm run typecheck` | TypeScript |
| `npm run viewer` | Builds the viewer that `map.ts` folds into each page |

`src/core/` is the logic, with no React: the map contract (`spec.ts`), the recipe (`recipe.ts`), composing, validating, the page and its automatic layout, the word caps, and the layout. `src/app/` is the viewer. `scripts/` is the command line and the scanners.
