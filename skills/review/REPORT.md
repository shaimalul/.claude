# Review Report

The report page and its rules, for Phase 6 of [SKILL.md](SKILL.md), and the follow-up TODO table for Phase 8. The report is an HTML page: write its content to `$ASSETS_DIR/review-report.content.html`, build `$ASSETS_DIR/review-report.html` from it, and write the report nowhere else.

## Report

`html-report` owns the page: load it and follow its steps 3 to 5, with its blocks ([SHAPES.md](../html-report/SHAPES.md)) and figure rules ([FIGURES.md](../html-report/FIGURES.md)). Write the fragment with the Write tool, then build the page:

```bash
node ~/.claude/skills/html-report/scripts/build-report.js "$ASSETS_DIR/review-report.content.html" "$ASSETS_DIR/review-report.html"
```

The fragment is the source: `check-review-run.js` and `/fix-review` read it. A change to the report is a change to the fragment and a rebuild.

### Rules

`check-review-run.js` enforces the mechanical rules: the four `data-part` markers (`result`, `agents`, `standards`, `spec`), a Result from the template, Standards rows in prefix order with each comment starting with its prefix and each Blocker row marked `class="key"`, the no-spec sentence, and in GitHub mode a pending review box with a known heading. The rest needs judgment:

- The headline states the result in its first line and the worst issue in its second, in seven words or fewer
- The lede names the worst issue in Standards and the worst issue in Spec, each in one sentence. Do NOT pick a single worst issue across both axes: the separation exists to stop one axis masking the other. A Spec-axis failure alone is enough to request changes
- Every finding is one numbered row, ready to paste: a link, then the comment text. GitHub mode links to the finding's `link` from Step C. Local mode links the absolute file path as a `file://` address, and a Spec finding with no line links the file
- The figure is the path through the code that the worst Standards finding sits on. A worst finding with no mechanism to draw has no figure: leave the `band` section out

### Template

```html
<!--title: Review: [PR title, or the branch] -->
<header class="mast"><div class="w">
  <p class="mast-name">Code review</p>
  <p class="mast-meta"><span>[owner/name, from the PR URL or git remote get-url origin]</span><span>[source] to [target]</span><span>[YYYY-MM-DD]</span></p>
</div></header>
<main>
<section class="lead"><div class="w">
  <h1><span class="ln"><span>[Approve. | Request changes. | Needs discussion.]</span></span><span class="ln"><span>[The worst issue.]</span></span></h1>
  <div class="lead-body">
    <p class="lede">[The worst issue in Standards. The worst issue in Spec. What to do first.]</p>
    <dl class="facts">
      <div><dt>Result</dt><dd data-part="result">[Approve | Request changes | Needs discussion]</dd></div>
      <div><dt>Standards</dt><dd>[X Blocker, X Nice to have, X Suggestion, X Need to check, X Question]</dd></div>
      <div><dt>Spec</dt><dd>[X findings | skipped, no spec available]</dd></div>
      <div><dt>Fixed point</dt><dd>[ref] ([short sha]), [X] files changed</dd></div>
    </dl>
  </div>
</div></section>

<section class="band"><div class="w">
  <h2>[What the figure proves]</h2>
  <p class="intro">[One or two sentences.]</p>
  <figure class="scene">[By FIGURES.md]</figure>
</div></section>

<section data-part="standards"><div class="w">
  <h2>[X Standards findings, Y to fix before merge]</h2>
  <p class="intro">[GitHub mode: Open a link to reach that line in the PR, click +, and paste the comment. Local mode: Each comment is ready to paste.]</p>
  <ol class="fl">
    <li class="key" data-line="42"><span class="num">1</span>
      <div><h3>[The finding in a few words]</h3><p class="where"><a href="[the finding's link]">src/services/userService.ts, line 42</a><span class="sev">Blocker</span></p></div>
      <div class="say" data-copy="Copy comment"><p>[Blocker] The `as` skips the check, so a bad shape only blows up at runtime. Can we use a type guard?</p></div>
    </li>
  </ol>
</div></section>

<section class="grey" data-part="spec"><div class="w">
  <h2>[X Spec findings]</h2>
  <p class="intro">[Spec source: path or issue reference. With no spec.md, only: No spec available. The Spec axis was skipped.]</p>
  <div class="scroll" role="region" aria-label="Spec findings" tabindex="0">
  <table class="tbl">
    <thead><tr><th>Kind</th><th>Where</th><th>What</th><th>The spec says</th></tr></thead>
    <tbody>
      <tr><td>Missing or partial</td><td><code>src/path/file.ts</code></td><td>[What the spec asked for that is not there]</td><td>[The quoted spec line]</td></tr>
      <tr><td>Not asked for</td><td><code>src/path/file.ts</code></td><td>[Behaviour in the diff the spec never requested]</td><td></td></tr>
      <tr><td>Implemented but wrong</td><td><code>src/path/file.ts</code></td><td>[How it diverges from the spec]</td><td>[The quoted spec line]</td></tr>
    </tbody>
  </table>
  </div>
</div></section>

<section><div class="w">
  <h2>What to do next</h2>
  <ol class="list">
    <li>[The most important action]</li>
    <li>[The second]</li>
    <li>[The third]</li>
  </ol>
  <div class="box"><h3>[A heading from Pending review states. GitHub mode only]</h3><p>[Its text]</p></div>
</div></section>

<section class="grey"><div class="w">
  <h2>How it was reviewed</h2>
  <ul class="list" data-part="agents">
    <li>security-agent</li>
    <li>architect-agent</li>
    <li>bug-finder-agent</li>
    <li>[Every other agent that was spawned, and no agent that was not]</li>
  </ul>
  <div class="scroll" role="region" aria-label="Review details" tabindex="0">
  <table class="tbl">
    <thead><tr><th>Detail</th><th>Value</th></tr></thead>
    <tbody>
      <tr><td>Mode</td><td>[Local branch | GitHub PR]</td></tr>
      <tr><td>Pull request</td><td>[Title, author, state, and the PR URL as a link. GitHub mode only]</td></tr>
      <tr><td>Files reviewed</td><td>[Frontend X: file1.tsx, file2.tsx. Backend X: service.ts. DevOps X: Dockerfile]</td></tr>
      <tr><td>Spec source</td><td>[path or issue, or "none available"]</td></tr>
      <tr><td>Review context</td><td>[The context text. Leave the row out when no CONTEXT was given]</td></tr>
    </tbody>
  </table>
  </div>
</div></section>
</main>
<footer class="foot"><div class="w"><p>Written by /review on [YYYY-MM-DD] from [the fixed point].</p></div></footer>
```

## Pending Review States

GITHUB mode only. Put the heading and text that match the state when the report is saved into the `box` under What to do next: "Pending review not posted yet" when there are postable findings, otherwise "Pending review not needed". After the user answers in Phase 6b, change the box to the state that matches the posting outcome in MACHINERY Step C, and build the page again.

| Heading                       | Text                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Pending review not posted yet | Waiting for your answer in chat. The payload is at [REVIEW_PAYLOAD path].                                                             |
| Pending review created        | Created 1 pending review with X inline comments on GitHub, at [PR URL as a link]. Click "Submit review" in GitHub to publish them.    |
| Pending review not needed     | No postable findings, so nothing was posted.                                                                                          |
| Pending review skipped        | You chose not to post. Each finding above links to its line; paste the comment there.                                                 |
| Pending review not posted     | The post was denied. The payload is at [REVIEW_PAYLOAD path]; post it later with the `gh api` call in MACHINERY Step C.               |
| Pending review already exists | You already have an unsubmitted pending review on this PR: [PR URL as a link]. Submit or delete it in GitHub, then post the payload at [REVIEW_PAYLOAD path]. |
| Pending review failed         | [The error]. The payload is at [REVIEW_PAYLOAD path].                                                                                 |

## Follow-up TODOs

```markdown
## Follow-up TODOs Created

| Priority | Description                        | File                |
| -------- | ---------------------------------- | ------------------- |
| High     | Fix SQL injection vulnerability    | src/api/users.ts:45 |
| Medium   | Extract duplicate validation logic | src/services/\*.ts  |
| Low      | Remove unused legacy alias         | utils.ts:12         |
```
