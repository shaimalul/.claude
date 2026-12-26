# Writing a recipe

The exact fields and their types are in `$PM/src/core/recipe.ts` and `$PM/src/core/spec.ts`; read them for the shape. This page is how to fill each part well. A small working recipe to start from is `$PM/examples/queue-decision/recipe.json`: a decision with every item hand-written (needs, options, steps, findings) and its own page.

## meta and summary

- `meta.title`: the system or the question, short ("checkout: from screen to API")
- `meta.subject`: one sentence on what the page covers
- `meta.source`: the repo, the commit, and the URL, so every code link opens the lines it shows
- `summary.lead`: two sentences that answer the goal before any tab is opened
- `summary.points`: two or three facts the reader should not miss; `tone: "warn"` for a caveat
- Marks: `==a key fact==` turns amber (the one point of the sentence) and `++a change++` turns bold. The build allows one mark in the lead and none in the key points: one highlight stands out, three cancel each other

## layers

Each layer is a column. Order them the way a request travels. Each one's `match` picks symbols by `kind`, `file`, `name`, `notName`, `notFile` (regular expressions), and `meta`; a symbol goes to the first layer that matches.

- `unit`: the noun for one item and for many, `["tool", "tools"]`. Every count on the page uses it; the build warns when a layer has none
- `label` and `subtitle`: `name`, `head` and `tail` (before the first and after the last dot), `file`, `base` (file name), `dir` (its folder), `doc` (first sentence of its docstring), or `meta:<key>`
- `code: true` on code layers: the Code tab shows the real lines
- `hideOnMap`: a layer every path shares (an entry point, a list of decisions). It stays in the overview, the catalog, and the Path tab
- `unusedWhenUnreached`: on a client or endpoint layer, marks what nothing reaches as unused code, hidden until the reader turns it on
- A layer of hand-written items matches nothing: `"match": { "kind": ["none"] }`

## groups

A group is a row band: a domain, a feature, a phase. `unit` names them (`["phase", "phases"]`, default areas). `pattern` is one regular expression, or a list, whose first capture names the group from a symbol's file. `names` gives each a readable name and `order` fixes their order. An item with no group of its own joins the one group its links bring. Two groups reaching it make it shared: a shared item in the first column sits in the top band, any other in the bottom band.

## links

`kinds` lists the fact links to draw (`calls`, `contains`, or the plan's `blocks`, `tests`, `adds`, `edits`). `through` is how many hidden helpers a link may pass through: a private helper between a service and its client is skipped, and the link runs straight from the service to the client.

## flows

A flow is one story told step by step, lane by lane. Write one for each question the goal names. Each step has `from` and `to` lanes, a `kind` (`in`, `auth`, `call`, `out`, `back`, `error`, `note`), a short `label`, and a `detail` sentence. `nodeIds` names the items the flow is about, so "Show on the map" can light them. `autoFlows` writes one flow per item of a layer from its real path, with fixed opening and closing steps.

## findings

A finding is something you checked, with `what` (the fact) and `so` (what to do about it). Severity: `risk` (it can break), `warn` (it costs), `info` (good to know). Name its items in `nodeIds`, or pick them with `match`. A finding you could not confirm is a question for the user, not a finding.

## catalog and timeline

`catalog.layer` names a layer whose items a reader picks from: tools, endpoints, decisions. `timeline` lists steps in order with a `status` (`done`, `now`, `next`, `later`); the plan scanner writes it from the Phase Index, and the `steps` view shows it.

## extra

Items and links the code cannot show: people, vendors, events, endpoints, options. A hand-written item may point its `code` at a file's lines without `text`; the composer reads the lines, and the validator checks them on every build. `extra.links` links one item to every item of a layer.

## prune

`{ "from": "<layer>" }` keeps only the items reachable from that layer: the way to map one domain of a big repo.

## page

The tabs and the views in each, designed with the user (SKILL.md step 3). Each view's type and options are in [views.md](views.md):

```json
"page": [
  { "name": "Decision", "views": [{ "type": "answer" }, { "type": "matrix", "rows": "needs", "across": "options" }, { "type": "steps" }] },
  { "name": "Repos", "views": [{ "type": "table", "layer": "repos", "columns": ["vitest", "Fix"], "risk": ["Critical, all deps"] }] }
]
```

The build rejects a view that names a missing layer or flow, a full-tab view sharing its tab, and two tabs with one name.
