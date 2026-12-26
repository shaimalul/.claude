# Report Shapes

The frame, the block bank, and a starting order for each kind of page, for step 3 of [SKILL.md](SKILL.md). The house look styles exactly these classes; the content picks which of them a page uses. [examples/review.content.html](examples/review.content.html) shows a full frame in use. The counts and markup rules are checked at build time (SKILL.md Page Contract).

## The Frame

A page needs only its title comment and one `<h1>`, the headline that states the answer. Every other part of the frame earns its place from the content:

| Part | Write it when | Leave it out when |
| --- | --- | --- |
| `mast` | A kind and two or three plain facts (repo, scope, date) place the page | The page answers one question with no repo or scope |
| `lede` | The answer needs a line on what follows and what to do next | The headline says it all |
| `facts` | The result has four or five names or numbers worth a glance | Fewer than four: say them in the lede |
| `band` | The result has a mechanism: the main figure sits there | No mechanism: the first section follows the lead |
| `grey` section | A block the reader treats apart: a diff, raw evidence | Any other section: plain is the default |
| Rail and section numbers | Never written: the build adds them at four or more sections | Under four sections the page has neither |
| `foot` | The sources are not named elsewhere on the page | They are |

A full frame, every part in use:

```html
<!--title: Kind: subject -->
<header class="mast"><div class="w">
  <p class="mast-name">Code review</p>
  <p class="mast-meta"><span>owner/repo</span><span>scope</span><span>27 Nov 2026</span></p>
</div></header>
<main>
<section class="lead"><div class="w">
  <h1><span class="ln"><span>First sentence.</span></span><span class="ln"><span>Second sentence.</span></span></h1>
  <div class="lead-body">
    <p class="lede">What follows from the answer, and what to do next.</p>
    <dl class="facts">
      <div><dt>Label</dt><dd>Value</dd></div>
    </dl>
  </div>
</div></section>
<section class="band"><div class="w"><h2>Takeaway</h2><p class="intro">One or two sentences.</p><!-- the figure --></div></section>
<section><div class="w"><h2>Takeaway</h2><!-- blocks --></div></section>
<section class="grey"><div class="w"><h2>Takeaway</h2><!-- blocks --></div></section>
</main>
<footer class="foot"><div class="w"><p>Who wrote it, on which date, from which source.</p></div></footer>
```

- `mast-name` is the kind of page. `mast-meta` holds two or three plain facts
- Each `<span class="ln">` is one line of the headline
- One `facts` row may be the KEY fact, the number the page is about: `<div class="key"><dt>Counted runs</dt><dd><span class="big">120</span>60 in each round</dd></div>`. It is set large, first in the rail on wide screens
- Amber is one highlight per section; a section that needs two highlights needs two sections
- Every content block sits inside `<div class="w">`

## Pick The Block

Name the SHAPE of each part of the result, then take the block that has that shape. The usual table is right only for rows of the same fields.

| The content is | Block |
| --- | --- |
| Rows of the same fields: many items, a few columns | `tbl` |
| Options compared on criteria, the options across the top | `matrix` |
| One thing's settings or properties, a label and a value each | `kv` |
| Claims checked, each with its result | `checks` |
| Events in time, or stages with a date or a step | `tl` |
| Words the reader must learn before the rest reads | `terms` |
| What a source said, word for word | `quote` |
| Code to read | `code`; a command to run is `cmd` |
| Files changed, or a folder layout | `tree` |
| Findings, or steps that each carry a comment to paste | `fl` |
| Two sides: before and after, two options | `split` |
| Three or four parts side by side | `cols` |
| One small mechanism under two to six cases (scenarios, failure modes, options) | `cases` |
| Two to eight values compared | `bars`; more series or a scale is a drawn chart (FIGURES.md) |
| A count out of 100 | `waffle` |
| The parts of one whole | `stack` |
| A trend beside a number in a sentence | `spark` |
| A path, a sequence, states, a before and after through named parts | a figure (FIGURES.md) |
| One framed statement | `box`; a plain list of items is `list`; detail a reader may skip is `details` |

Three sections in a row built from the same blocks read as one template repeated, and `hr/rhythm` refuses them: give one section the shape its content has, or merge them.

Done when each part of the result has a block from this table, and you can name the shape that picked it.

## Kinds

| Kind          | The headline says                         | Sections after the lead, in order                                                             | The figure shows                                   |
| ------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Code review   | The result, then the worst finding        | Owned by `review` REPORT.md                                                                   | The path through the code the worst finding is on  |
| Research      | The recommendation                        | What each source gives (band), the sources with take and leave (`tbl`), how it was checked (`checks`), what it leads to (`split`, `box`) | Each source feeding one part of the result |
| Session recap | Where things stand now                    | The stations (band), what happened in order (`tl`), what is on disk (`tree`), what waits for the user (`list`) | A line of stations from start to now      |
| Plan overview | How many phases, and where the plan is    | The phases (band), the command to run next (`cmd`), the phases (`tl`), the decisions (`tbl`), out of scope (`list`) | The phases in order, the current one marked |
| Comparison    | The pick                                  | What each option adds or removes (band or `cases`), the trade-offs (`matrix`), the recommendation (`box`) | What each option adds or removes |
| Quality sweep | Pass or fail, then the worst failure      | The checks (`checks`), the failures (`fl`), the predicted risks (`list`)                       | A figure only when a failure has a mechanism       |

A kind is a starting order, not a skeleton. Reorder, drop, or repeat its sections, and swap any block for the one Pick The Block gives the content. A result that fits no kind composes its own order from the bank. An empty section never ships.

## Figures In The Layout

- Several figures on one page are fine. Each states its own claim; the main figure's claim is the headline's
- Two small figures side by side: one `<figure class="scene">` in each half of a `split`. Draw each on a narrow `viewBox`, about `0 0 460 H`, so names stay readable at half width. Below 900px the halves stack, and each such figure keeps a 460px minimum width, scrolling inside its frame

## Blocks

`data-copy="Label"` on a block adds a button that copies the text of its first `<p>`.

### Numbered rows: `fl`

For findings and for steps in order. `class="key"` on an `<li>` sets its numeral in the accent colour. `data-line="43"` lights the diff row with `id="L43"` while the reader points at the row.

```html
<ol class="fl">
  <li data-line="43"><span class="num">1</span>
    <div><h3>The fallback is silent</h3><p class="where"><a href="file:///abs/path/run-specs.sh">run-specs.sh, line 43</a><span class="sev">Nice to have</span></p></div>
    <div class="say" data-copy="Copy comment"><p>The text to paste.</p></div>
  </li>
</ol>
```

A row with sub-points puts them in `<ul class="list say"><li>…</li></ul>` in place of the `say` div: they show as dots separated by hairlines, level with the row's `h3`. Keep each bullet to one short point (lead with `<strong>Label:</strong>` when pairing a risk and its fix); put a concrete example or longer explanation in `<details><summary>Example</summary><p>…</p></details>` under the bullet so the list stays scannable.

### Diff: `diff`

Inside a `grey` section.

```html
<p class="file">path/to/file.sh</p>
<div class="scroll" role="region" aria-label="The diff" tabindex="0">
<table class="diff"><tbody>
  <tr class="hunk"><td></td><td></td><td>@@ -33,6 +33,16 @@</td></tr>
  <tr class="add" id="L43"><td class="n">43</td><td class="s">+</td><td>the new line</td></tr>
  <tr class="del"><td class="n">62</td><td class="s">&minus;</td><td>the old line</td></tr>
</tbody></table>
</div>
```

### Table: `tbl`

A status cell takes `class="yes"`, `class="warn"`, or `class="open"`. `class="r"` right-aligns a number column. `<span class="sub">` is a second, quieter line in a cell.

A table of numbers to compare sits in a `<details><summary>The numbers</summary>…</details>` under its chart (FIGURES.md Pick The Figure, checked by `hr/chart`).

```html
<div class="scroll" role="region" aria-label="Checks" tabindex="0">
<table class="tbl">
  <thead><tr><th>Claim</th><th>Result</th><th>Evidence</th></tr></thead>
  <tbody>
    <tr><td>The claim</td><td class="yes">Holds</td><td>Where it was checked</td></tr>
  </tbody>
</table>
</div>
```

### Bars: `bars`

For two to eight values compared. `--v` is the value as a percent of the largest.

```html
<ul class="bars">
  <li class="key"><span>Label</span><span class="bt"><span class="bf" style="--v:50.6"></span></span><span class="bv">61,781</span></li>
</ul>
```

### The small blocks

```html
<div class="split"><div><h3>One side</h3><p>Text.</p></div><div><h3>Other side</h3><p>Text.</p></div></div>
<div class="box"><h3>One framed statement</h3><p>Text.</p></div>
<ul class="list"><li>An item</li></ul>
<ol class="list"><li>A numbered item</li></ol>
<div class="cmd" data-copy="Copy command"><p>/implement-phase ai_plans/x/01-phase.md</p></div>
<details><summary>Example</summary><p>Collapsible explanation or example, styled as an inset panel.</p></details>
<p class="intro">One or two sentences under a heading.</p>
<p class="aside">A small note under a block: what was cut, what was not checked.</p>
```

A shortened line or a cut part of a diff says so in an `aside`.

### Matrix: `matrix`

Options across the top, criteria down the side. Each body row opens with `<th scope="row">` (`hr/matrix`). `<col class="pick">` tints the option the page recommends, and counts as the section's amber.

```html
<div class="scroll" role="region" aria-label="Queue libraries" tabindex="0">
<table class="tbl matrix">
  <colgroup><col><col class="pick"><col></colgroup>
  <thead><tr><td></td><th scope="col">BullMQ</th><th scope="col">Bee</th></tr></thead>
  <tbody>
    <tr><th scope="row">Retries</th><td class="yes">Built in</td><td class="warn">By hand</td></tr>
  </tbody>
</table>
</div>
```

### Label and value: `kv`, `terms`

`kv` sets the labels down the left, one row per property; `class="key"` on a row marks the one that matters. `terms` sets each term over its meaning.

```html
<dl class="kv"><div><dt>Owner</dt><dd>Payments team</dd></div><div><dt>Runtime</dt><dd>Node 22</dd></div></dl>
<dl class="terms"><div><dt>Seam</dt><dd>A place where behaviour changes without an edit there.</dd></div></dl>
```

### Checks: `checks`

Each row opens with its status word (`hr/checks`), then the claim and where it was checked.

```html
<ul class="checks">
  <li><span class="yes">Holds</span><div><p>The image pins Chrome</p><p class="where">Dockerfile line 1</p></div></li>
  <li><span class="open">Not checked</span><div><p>Chrome 158 breaks Cypress 15</p><p class="where">The script was not run</p></div></li>
</ul>
```

### Timeline: `tl`

Each event opens with its time, date, or step (`hr/tl`). `class="key"` marks now, or the turning point.

```html
<ol class="tl">
  <li><span class="when">09:12</span><div><h3>Deploy 4.2 starts</h3><p>The rollout begins.</p></div></li>
  <li class="key"><span class="when">09:20</span><div><h3>Errors rise</h3><p>The checkout error rate passes 2%.</p></div></li>
</ol>
```

### Code and files: `code`, `tree`

A code block sits in a scroll region (`hr/scroll`), with its path in a `file` line above. A tree nests `<ul>`s; each file may carry a status word and its `+` and `&minus;` counts.

```html
<p class="file">scripts/run.sh</p>
<div class="scroll" role="region" aria-label="The code" tabindex="0"><pre class="code"><code>npx cypress run</code></pre></div>
<ul class="tree"><li><span class="path">skills/</span><ul>
  <li><span class="path">SHAPES.md</span><span class="warn">Changed</span><span class="delta">+40 &minus;6</span></li>
</ul></li></ul>
```

### Quote: `quote`

Words a source said, ending with who said it and where (`hr/quote`).

```html
<blockquote class="quote"><p>Pin the browser in CI.</p><p class="by">Cypress issue 1234</p></blockquote>
```

### Columns: `cols`

Three or four `<div>` panels split by hairlines (`hr/cols`). Two sides are a `split`; more than four is a table.

```html
<div class="cols"><div><h3>Read</h3><p>The API reads the flag.</p></div><div><h3>Write</h3><p>…</p></div><div><h3>Ship</h3><p>…</p></div></div>
```

### Small multiples: `cases`

The same small drawing once per case, so the eye sees only the difference. Two to six cases, each a status word, an `h3`, and an `<svg class="mini">` on one shared `viewBox` (`hr/cases`). The part that differs takes `class="chg"` and wears the case's status colour. Draw by FIGURES.md, at about `0 0 240 128`, labels 14 units or more.

```html
<div class="cases">
  <div class="case"><p class="yes">Holds</p><h3>Cache hit</h3><svg class="mini" viewBox="0 0 240 128" role="img" aria-label="The API reads Redis and returns."><g class="node chg"><rect x="8" y="40" width="96" height="48"/><text x="20" y="70">Redis</text></g></svg></div>
  <div class="case"><p class="open">Fails</p><h3>Redis down</h3><svg class="mini" viewBox="0 0 240 128" role="img" aria-label="The API waits on Redis until it times out.">…</svg></div>
</div>
```

### Small charts: `waffle`, `stack`, `spark`

A number that does not measure a span in a drawing gets a small chart beside it, and each counts as the chart a numbers table needs (`hr/chart`).

- `waffle`: a count out of 100. `data-v` is a whole number from 0 to 100; the build draws the 100 cells (`hr/waffle`)
- `stack`: one whole split in parts. Each `seg` sets `--v`, the parts add to 100, and each names itself; `class="key"` marks the part that matters (`hr/stack`)
- `spark`: a trend inside a sentence, one `polyline` on `0 0 100 24`, its values in the `aria-label` (`hr/spark`)

```html
<div class="waffle" role="img" aria-label="94 of 100 reads hit Redis" data-v="94"></div>
<div class="stack" role="img" aria-label="Redis serves 94k of 100k reads"><span class="seg key" style="--v:94">Redis 94k</span><span class="seg" style="--v:6">Postgres 6k</span></div>
<p class="intro">CI minutes fell from 52 to 11 <svg class="spark" viewBox="0 0 100 24" role="img" aria-label="52, 40, 31, 11"><polyline points="0,2 33,8 66,14 100,22"/></svg></p>
```
