/**
 * WR html-report: the page contract build-report.js holds a content fragment to.
 * Each rule the skill's prose used to state is a FAIL with its fix; the example
 * fragment, the skill's starting point, passes them all.
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const SKILL = path.join(__dirname, '..', '..', '..', 'skills', 'html-report');
const { findProblems } = require(path.join(SKILL, 'scripts', 'page-contract'));

const EXAMPLE = fs.readFileSync(path.join(SKILL, 'examples', 'review.content.html'), 'utf8');
const rulesOf = content => [...new Set(findProblems(content).map(problem => problem.ruleId))];
const swap = (from, to) => {
  assert.ok(EXAMPLE.includes(from), `example lacks ${from}`);
  return rulesOf(EXAMPLE.replace(from, to));
};
const FACT = '<div><dt>Findings</dt><dd>4, none blocking</dd></div>';
const NODE = '<g class="node"><rect x="4" y="20" width="196" height="60"/><text x="20" y="57">CYPRESS_BROWSER set?</text></g>';

describe('WR html-report page contract: the page', () => {
  test('the example fragment passes every rule', () => assert.deepEqual(rulesOf(EXAMPLE), []));

  test('a fragment holds content only', () => {
    assert.deepEqual(swap('<main>', '<style>h1{color:red}</style><main>'), ['hr/fragment-only']);
  });

  test('the headline is two sentences of seven words or fewer', () => {
    assert.deepEqual(swap('The pin works.', 'The pin works for every single run we have.'), ['hr/headline']);
    assert.deepEqual(swap('The pin works.', 'The pin works. It is fast.'), ['hr/headline']);
  });

  test('the lede takes three sentences at most', () => {
    assert.deepEqual(swap('Fix finding 1 before the commit.', 'Fix finding 1 before the commit. Then rerun.'), ['hr/lede']);
  });

  test('the facts hold four or five rows, one key at most', () => {
    assert.deepEqual(swap(FACT, ''), ['hr/facts']);
    assert.deepEqual(swap(FACT, FACT.replace('<div>', '<div class="key">').repeat(2)), ['hr/facts']);
  });

  test('each section has one h2 that states the takeaway, not a topic word', () => {
    assert.deepEqual(swap('<h2>Four findings, one to fix now</h2>', ''), ['hr/section-h2']);
    assert.deepEqual(swap('<h2>Four findings, one to fix now</h2>', '<h2>Findings</h2>'), ['hr/takeaway']);
  });

  test('the content picks the shade of each section: two plain sections in a row build', () => {
    assert.deepEqual(swap('<section class="grey">', '<section>'), []);
  });

  test('classes come from the house look; a typed diagram inside the svg may use its own', () => {
    assert.deepEqual(swap('<p class="intro">Each', '<p class="callout">Each'), ['hr/class']);
    assert.deepEqual(swap('<g class="node">', '<g class="node lifeline">'), []);
  });

  test('the fragment adds no inline style or motion of its own', () => {
    assert.deepEqual(swap('<p class="intro">Each', '<p class="intro" style="color:red">Each'), ['hr/motion']);
    assert.deepEqual(swap('</svg>', '<animate attributeName="x" dur="1s"/></svg>'), ['hr/motion']);
  });
});

describe('WR html-report page contract: blocks', () => {
  test('a table sits in a keyboard-reachable scroll region', () => {
    assert.deepEqual(swap('<div class="scroll" role="region" aria-label="Checks" tabindex="0">', '<div class="scroll">'), ['hr/scroll']);
  });

  test('a status cell holds its word, and amber marks one block per section', () => {
    assert.deepEqual(swap('<td class="yes">Holds</td>', '<td class="yes"></td>'), ['hr/status-word']);
    assert.deepEqual(swap('<li data-line="42"><span class="num">2</span>', '<li class="key" data-line="42"><span class="num">2</span>'), []);
    assert.deepEqual(rulesOf(EXAMPLE.replace(/<li data-line="4(\d)">/g, '<li class="key" data-line="4$1">')), []);
    const keyBar = '<ul class="bars"><li class="key"><span>CI</span><span class="bt"><span class="bf" style="--v:50"></span></span><span class="bv">61</span></li></ul>';
    assert.deepEqual(swap('<li data-line="42"><span class="num">2</span>', `${keyBar}<li class="key" data-line="42"><span class="num">2</span>`), ['hr/amber']);
  });

  test('a diff writes the minus sign as &minus; and ids every added row', () => {
    assert.deepEqual(swap('<td class="s">&minus;</td>', '<td class="s">-</td>'), ['hr/diff']);
    assert.deepEqual(swap('<tr class="add" id="L44">', '<tr class="add">'), ['hr/diff']);
  });

  test('a bar is a percent from 0 to 100 with its number printed', () => {
    const bars = '<ul class="bars"><li><span>CI</span><span class="bt"><span class="bf" style="--v:120"></span></span><span class="bv"></span></li></ul>';
    assert.deepEqual(swap('<p class="intro">Each', `${bars}<p class="intro">Each`), ['hr/bars']);
  });
});

describe('WR html-report page contract: figures', () => {
  test('a figure has an svg the reader can name and a caption with its source', () => {
    assert.deepEqual(swap(' role="img" aria-label="If CYPRESS', ' aria-hidden="true" data-x="If CYPRESS'), ['hr/figure']);
    assert.deepEqual(swap(/<figcaption>[^<]*<\/figcaption>/.exec(EXAMPLE)[0], ''), ['hr/figure']);
  });

  test('a figure has no steps: step numbers and step captions are refused', () => {
    assert.deepEqual(swap('<g class="node">', '<g class="node" data-step="1">'), ['hr/figure-static']);
    assert.ok(swap('<figcaption>', '<ol class="steps"><li>One.</li><li>Two.</li><li>Three.</li></ol><figcaption>').includes('hr/figure-static'));
  });

  test('a figure does not move: draw-in edges and settling parts are refused', () => {
    assert.deepEqual(swap('<path class="edge" d="M200 50H262"/>', '<path class="edge draw" pathLength="1" d="M200 50H262"/>'), ['hr/figure-static']);
    assert.deepEqual(swap('<g class="node">', '<g class="node" data-settle>'), ['hr/figure-static']);
  });

  test('edges come before the nodes and stay within the budget', () => {
    assert.deepEqual(rulesOf(EXAMPLE.replace('</svg>', '<path class="edge" d="M1 1H9"/></svg>')), ['hr/figure-edge']);
    assert.deepEqual(swap(NODE, NODE.repeat(9)), ['hr/figure-budget']);
  });

  test('a node name fits its box', () => {
    assert.deepEqual(swap('<text x="20" y="57">CYPRESS_BROWSER set?</text>', '<text x="20" y="57">CYPRESS_BROWSER is set by the CI job?</text>'), ['hr/figure-label']);
  });
});

// A daily-task page: build-report.js refuses the bad fragment with every rule expect.json names, and builds its good twin
describe('WR html-report daily-task page', () => {
  const dir = path.join(__dirname, 'writing-fixtures', 'html-report');
  const build = (...args) => spawnSync('node', [path.join(SKILL, 'scripts', 'build-report.js'), ...args], { encoding: 'utf8' });
  Object.entries(JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8'))).forEach(([bad, { rules }]) => {
    test(`${bad} is refused with ${rules.join(', ')}, and its good twin builds`, () => {
      const scratch = fs.mkdtempSync(path.join(__dirname, '.writing-scratch-'));
      try {
        const refused = build(path.join(dir, bad), path.join(scratch, 'bad.html'));
        assert.equal(refused.status, 1);
        assert.deepEqual(rules.filter(rule => !refused.stderr.includes(`FAIL ${rule} `)), [], refused.stderr);
        const built = build(path.join(dir, bad.replace(/^bad\//, 'good/')), path.join(scratch, 'good.html'));
        assert.equal(built.status, 0, built.stderr);
      } finally {
        fs.rmSync(scratch, { recursive: true, force: true });
      }
    });
  });
});
