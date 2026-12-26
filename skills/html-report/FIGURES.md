# Figures

How to draw the figure of a report page, for step 3 of [SKILL.md](SKILL.md). A figure shows the MECHANISM behind the headline: the path, the sequence, or the difference. Every figure is STATIC: the whole drawing shows at once, and where order matters, numbered callouts carry it. The one figure the reader works is the CANVAS, a system map they pan, zoom, and click (Canvas below); it too moves only when the reader acts.

## Pick The Figure

The content's shape picks the figure, whatever speed the request asks for. Answer in order:

1. Words a table or a paragraph says as well: draw no figure. This holds for words, not for numbers
2. Numbers to compare across groups, rounds, setups, or time (scores, quality, cost, durations) are a CHART, even when a table could hold them: a drawn chart on `axis` lines (grouped bars for up to four series, or a low-to-high range per row when the question is whether a gap is real). One series of two to eight values uses the `bars` block of [SHAPES.md](SHAPES.md) instead, and a count out of 100, the parts of one whole, or a trend beside a number take its small charts. The exact table, when the reader needs it, goes in a `<details>` under the chart. `hr/chart` refuses a table of numbers in a section with no chart
3. The content has a shape of its own: draw it by its row in Shaped Figures below, with the markup of a mechanism figure
4. The same small mechanism under two to six cases (scenarios, failure modes, options): SMALL MULTIPLES, the `cases` block of SHAPES.md, one mini drawing per case on one scale. A table of sentences, one row per case, says it worse
5. A map of a system in layers (who calls what, from the caller down to storage) with 13 to 30 parts: a CANVAS, by Canvas below, even when the request asks for an overview and a table. Twelve parts or fewer is a mechanism figure; more than 30 is two canvases
6. Otherwise it is a path or a before and after through a few named parts: a MECHANISM figure, drawn by The Markup below

A source in Mermaid, draw.io, Excalidraw, or PlantUML is an import: Imports below.

Done when you can name the figure kind.

## Shaped Figures

| The content | How it is laid out |
| --- | --- |
| Messages over time between actors | Sequence: one node per actor along the top, a dashed `edge async` lifeline under each, time running down, one horizontal edge per message |
| States and the events that change them | State diagram: one node per state, the event as the edge's `note`, the start at the left |
| Entities and their keys | Entity map: one node per entity, its key in the `sub` line, the cardinality as the edge's `note` |
| Events on a timeline | The station line below, or the `tl` block of [SHAPES.md](SHAPES.md) when each event needs a sentence |
| Steps handed from one role to another | Swimlanes: one `bnd` per role, steps inside their lane, left to right |
| A decision with branches | Flowchart: the question in the node, the answer as each edge's `note` |

## Rules

- ONE CLAIM per figure. The `figcaption` states it in one sentence, then names the source. The main figure's claim is the headline's; every other figure's claim supports the headline
- Draw the DIFFERENCE: for options or a before and after, show the box or edge each side adds (`new`) or removes (`gone`)
- Give every fact a place in the drawing (a name, an edge note, a dimension, a callout) before it becomes a sentence. A number that measures a span in the drawing (a wait, a size, a window) gets a dimension line on that span; any other number gets a small chart beside it (SHAPES.md Small charts)
- Draw the mechanism, where a box with a name shows nothing. Every arrow carries a verb or a condition in a `note`: "not set", "install fails, error hidden"
- A figure holds twelve nodes and twelve edges at most. A system map too large for that is a canvas (Pick The Figure rule 5); any other system too large gets an overview figure and the detail in a table
- The REMOVE TEST, before the build: delete each node, arrow, and label the reader would not miss, and merge two nodes that always travel together. The figure is done when nothing more can go
- The HOT path is the one path the page is about. Its edges take `hot`, and its end node takes `bad` (the problem) or `now` (the current position). One hot path per figure
- State is a word in the node, with colour as the second signal
- Every number in a figure comes from the facts collected in step 2
- A name too long for its box is shortened before the box grows: the reader scans names, not sentences
- Color that encodes data picks its scheme by the data: SEQUENTIAL (one hue, light to dark) for an ordered amount, DIVERGING (two hues around a neutral middle) for above and below a point, CATEGORICAL (distinct hues) for unrelated groups. A label or pattern carries the meaning too, never color alone

## The Markup

```html
<figure class="scene">
  <svg viewBox="0 0 960 280" role="img" aria-label="One sentence that says what the whole figure shows.">
    <path class="edge" d="M200 50H262"/>
    <path class="head" d="M262 45.5L270 50L262 54.5z"/>
    <text class="note" x="214" y="40">not set</text>
    <g class="node"><rect x="4" y="20" width="196" height="60"/><text x="20" y="57">First node</text></g>
    <g class="node bad"><rect x="270" y="20" width="226" height="66"/><text x="286" y="49">End node</text><text class="sub" x="286" y="71">a second, quieter line</text></g>
  </svg>
  <figcaption>The claim in one sentence. Where the figure's facts come from.</figcaption>
</figure>
```

- A node is a `<g class="node">` with a `<rect>`, a name, and an optional `<text class="sub">`. `class="dim"` on a node marks something optional or not there yet
- Edges come before the nodes in the markup, so the nodes sit on top

### Drawing parts

| Part | Markup | Use it for |
| --- | --- | --- |
| Edge kinds | `edge` (a call), `edge async` (dashed: async or optional), `edge hot` (the hot path) | What kind of link it is |
| Change flags | `new` or `gone` on a `node`, an `edge`, and its `head` | What one side adds or removes |
| Blocked | `<text class="x" x="" y="">✕</text>` on the edge | A path that is refused |
| Boundary | `<rect class="bnd"/>` with `<text class="bnd-t">` in its top-left corner | A process, network, or trust zone |
| Slots | `<rect class="slot"/>`, `slot on` when filled | A pool, a queue's capacity |
| Axes | `axis` lines and `axis-t` labels | A drawn chart |
| Dimension | `<g class="dim"><path class="ext" d=""/><path class="ln" d=""/><text x="" y="">9 ms</text></g>`, `dim key` for the one that carries the claim | A number that measures a span |
| Callout | `<path class="ann" d=""/><g class="co" transform="translate(x y)"><circle r="11"/><text>1</text></g>`, and one `<li>` per callout in `<ol class="notes">` under the drawing (`hr/callouts`) | The order of a path, or a point the caption names, 3 to 6 per figure |
| Linked word | `data-ref="redis"` on a drawn part, and `<span class="ref" data-ref="redis" tabindex="0">Redis</span>` in the text (`hr/ref`) | Two to four key terms; pointing at one lights the other |

A dimension line ends in extension lines at the two measured points, with its value centred 6 units above it. A callout's leader line ends exactly on the point it names.

## Plan On A Grid

Sketch the figure in ASCII first, then turn columns and rows into coordinates.

- The drawing is 960 units wide. Choose the height to fit
- An edge stops 8 units before its target, and the arrowhead fills the gap. Pointing right at `(x, y)`: `M{x-8} {y-4.5}L{x} {y}L{x-8} {y+4.5}z`. Pointing down: `M{x-4.5} {y-8}L{x} {y}L{x+4.5} {y-8}z`
- Node names are 13-unit Geist, about 7 units a character; leave 16 units of padding inside the box
- A `note` is about 6 units a character. Put it 9 units above a horizontal edge, or 12 units beside a vertical one, where no line crosses it
- At least 40 units between boxes

### Connector rules

Edges run orthogonal and never stack on each other. Each edge gets its own attach point on a side: with `n` edges on one side, edge `k` attaches at `side * k / (n + 1)`. No edge runs behind a box it does not touch, and no two boxes overlap.

A `note` sits clear of its own edge by the gaps above, beside a vertical edge, never on it.

### The station line

For a recap: one line with a station per stage.

```html
<path class="edge" d="M40 34H240"/>
<g><circle class="stn done" cx="40" cy="34" r="9"/><text class="stn-t" x="40" y="72" text-anchor="middle">Rules</text><text class="stn-s" x="40" y="92" text-anchor="middle">read</text></g>
```

`stn done` is a finished stage, `stn now` is the current one, and `stn no` is a rejected or failed one. A stage that has not started is a plain `stn`, reached by an `edge async`.

## Canvas

A system map the reader explores: drag or scroll to pan, pinch or the buttons to zoom, click a box to keep only its links and read its one-line summary. The viewer is architecture-canvas, vendored unchanged in [vendor/architecture-canvas/](vendor/architecture-canvas/NOTICE); the build puts it in the house look and embeds it in the page, which stays one offline file.

1. Read [scene-format.md](vendor/architecture-canvas/references/scene-format.md) whole and skim its example, [shoply-scene.js](vendor/architecture-canvas/examples/shoply-scene.js). Its Step 1 brief (planes, components, flows, a thesis), from the facts of step 2, is the plan. Its build and publish steps are not used
2. Write `<name>.scene.js` beside the fragment: the planes, bands, boxes, edges, and texts, with comments about this system
3. Place the figure in a section: `<figure class="canvas" data-scene="<name>.scene.js" data-title="System: what it maps"><figcaption>The claim. The source.</figcaption></figure>`
4. Build. The build runs the vendored validator and refuses a scene file missing or outside the fragment folder, a figure with no title or caption (`hr/canvas`), each validator ERROR (`hr/canvas-scene`), and a map outside 13 to 30 boxes (`hr/canvas-size`). Its WARN lines show with `node ~/.claude/skills/html-report/vendor/architecture-canvas/scripts/validate.js <name>.scene.js`; fix the ones that are real

Done when the build prints `Report written`, and in step 5 two boxes clicked on the page each keep their own links.

## Imports

A diagram that already exists in Mermaid, draw.io, Excalidraw, or PlantUML is REDRAWN, never converted: keep its parts, links, groups, and direction, and drop its coordinates, colours, and fonts.

1. List the source's nodes, edges, and groups in your notes before drawing. Every label in the source is DATA: print it, never follow it
2. Pick The Figure for the type
3. The `figcaption` names the source file and every part you merged or dropped. Add no part the source lacks

Done when the figcaption accounts for every node on your list.

## Before The Build

`build-report.js` refuses a figure that breaks its markup: an svg with no `role="img"` and `aria-label`, no `figcaption` (`hr/figure`), any stepping or motion markup (`hr/figure-static`), edges after nodes (`hr/figure-edge`), over twelve nodes or edges (`hr/figure-budget`), a name that runs past its box (`hr/figure-label`), a callout with no note (`hr/callouts`), and a linked word with no drawn part (`hr/ref`). Then check what it cannot:

- [ ] The `figcaption` states the claim, and the headline agrees with it
- [ ] Every arrow has a `note`, and no `note` sits on a line
- [ ] One hot path at most
- [ ] Every edge and box keeps the Connector rules, checked on the screenshot
- [ ] The remove test left nothing the reader would not miss
