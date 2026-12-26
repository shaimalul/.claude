# Views

A page is built from these views. Pick each by the question its reader asks (the Answers column). The options are in `$PM/src/core/pageTypes.ts`; every view also takes `title`, `note`, and `half`.

| View | Answers | Reads | Options |
| --- | --- | --- | --- |
| `answer` | What is the answer, in two sentences | `summary`, the counts per layer | |
| `matrix` | Which option meets which need | Links from one layer's items to another's | `rows`, `across` (layer ids); else the first two drawn layers |
| `steps` | What happens in order, and where are we now | `timeline`, each step with a status | |
| `table` | How does each item compare, fact by fact | A layer's items and their `facts` | `layer`, `columns` (fact labels), `risk` (columns red above zero), `change` (columns in bold ink where they name a change) |
| `grid` | Where does it hurt, area by layer | Groups, layers, findings | `heat`: each cell only its finding count, tinted by the worst |
| `stack` | What is the system, at a first look | Layers top to bottom, items as boxes | `layers`; a band of more than 8 items rolls up by group |
| `pipeline` | What stages does one thing pass through | Layers left to right, a count and examples each | |
| `spread` | How do the items spread over one value (a version, an owner, a status) | A layer's items grouped by one fact, sorted bars, names under each | `layer`, `fact`, `bucket: "major"` |
| `crosstab` | Which items hold which entries of a list (packages, features, flags) | A list fact split into columns; items with the same entries share one row | `layer`, `fact` |
| `findings` | What should I know before a change | `findings`, worst first, one line each, opened on a click | `limit`: the worst few and a link to the rest |
| `flow` | What calls what, in order, in one request | One flow as a sequence diagram: lanes are systems, arrows are calls and answers | `flow` (its id) |
| `chain` | What happens in this one request, at a glance | One flow as numbered cards: who hands what to whom; a card opens its detail | `flow` (its id) |
| `storyline` | What happens in this process, and how it changes | One or two flows as numbered steps, who hands what to whom; two sit side by side as before and after | `flows` (ids) |
| `stories` | Which stories can I follow | `flows`, as a list that opens each | |
| `bars` | Which is biggest | Shared code (`hotspots`) or items per group (`size`) | `of` |
| `coupling` | Which areas share code | Groups against groups, a cell the shared items | |

These fill a tab alone, with their own layout and side panel:

| View | Answers | When |
| --- | --- | --- |
| `paths` | What does each entry reach, end to end | Each first-column item runs one straight path (a tool, its service, its client, its endpoint) |
| `map` | What calls what, when paths branch | Code paths a reader must trace by hovering; up to about 40 items in view |
| `flows` | Every story, picked from a list | More than two flows |
| `catalog` | Which item do I want, with its details and code | A layer a reader picks from, such as tools or endpoints |

Where items open: the tab with `map`, else `paths`, else `grid`. Every "Show on…" button and search opens items there; a `table` or `stack` opens its item beside itself.

## How to choose

- A request between systems (an agent calls a tool, a service calls an API) is a `chain` on a first page, and a `flow` (lanes and arrows, who waits on whom) only in a deep-dive tab for a reader who traces calls. A process among people, teams, or jobs (an advisory reaches 22 repos, an owner picks a fix) is a `storyline`: arrows between "Epic" and "Repo owners" say nothing a numbered step does not say better
- Code a reader will want to dive into gets the `map`, in its own tab, even when its paths run straight. Straight paths also get `paths` beside it: the table to scan, the map to dive. The map is left out only when it is TANGLED (`$PM/src/core/shape.ts`), and the build drops it there
- Many similar items (repos, services, tools) get a fleet view before their table: a `spread` for each value that drifts and a `crosstab` for each list they share. The table comes after, for the one item a reader looks up
- A view earns its place by its takeaway. When the honest heading is weak ("Accounts has 3 controllers"), leave the view out

## Tabs

The first tab answers the goal. Then one tab per deep dive the reader will take, named in the reader's words ("Fleet", "Why", "Every tool"), most asked first, findings last. A deep-dive tab holds the full-screen view for it or two to three views that answer one question. Three to five tabs is the usual range. A tab that repeats another tab's answer goes: the map makes a paths table redundant, and one traced call on the first page makes a tab of every call redundant.

| Content | A page that worked |
| --- | --- |
| A decision over many repos | Decision (answer, matrix, steps) · Why (storyline before and after) · Findings · Fleet (spread, spread, crosstab) · Repos (spread by fix) |
| A code review for a round table | Where it hurts (answer, grid with heat, findings) · Fix first (steps) · Shared code (bars, coupling) · Stories (chains) |
| Onboarding to a service | How it works (answer, stack, chain, findings) · Map · Tools (catalog) |

