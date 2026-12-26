/**
 * HB: html-report's block bank. Each block builds in the house look, the contract refuses
 * the markup that breaks it with the fix, and the frame grows only the parts the content needs.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SKILL = path.join(CONFIG_DIR, 'skills', 'html-report');
const { findProblems } = require(path.join(SKILL, 'scripts', 'page-contract'));

const LEAD = '<!--title: Recap: checkout flag -->\n<main><section class="lead"><div class="w"><h1><span class="ln"><span>The flag can go.</span></span></h1></div></section>';
const section = (blocks, heading = 'Three files still read the flag') => `<section><div class="w"><h2>${heading}</h2>\n${blocks}\n</div></section>`;
const page = (...sections) => `${LEAD}\n${sections.join('\n')}\n</main>`;
const rulesOf = content => [...new Set(findProblems(content).map(({ ruleId }) => ruleId))];
const scroll = (inner, label = 'Options') => `<div class="scroll" role="region" aria-label="${label}" tabindex="0">${inner}</div>`;

const KV = '<dl class="kv"><div><dt>Owner</dt><dd>Payments team</dd></div><div><dt>Runtime</dt><dd>Node 22</dd></div></dl>';
const ROW = '<tr><th scope="row">Retries</th><td class="yes">Built in</td><td class="warn">By hand</td></tr>';
const MATRIX = scroll(`<table class="tbl matrix"><colgroup><col><col class="pick"><col></colgroup><thead><tr><td></td><th scope="col">BullMQ</th><th scope="col">Bee</th></tr></thead><tbody>${ROW}</tbody></table>`);
const CHECK = '<li><span class="yes">Holds</span><div><p>The image pins Chrome</p><p class="where">Dockerfile line 1</p></div></li>';
const CHECKS = `<ul class="checks">${CHECK}</ul>`;
const EVENT = '<li><span class="when">09:12</span><div><h3>Deploy 4.2 starts</h3><p>The rollout begins.</p></div></li>';
const TL = `<ol class="tl">${EVENT}</ol>`;
const TERMS = '<dl class="terms"><div><dt>Seam</dt><dd>A place where behaviour changes without an edit there.</dd></div></dl>';
const QUOTE = '<blockquote class="quote"><p>Pin the browser in CI.</p><p class="by">Cypress issue 1234</p></blockquote>';
const CODE = `<p class="file">run.sh</p>${scroll('<pre class="code"><code>npx cypress run</code></pre>', 'The code')}`;
const TREE = '<ul class="tree"><li><span class="path">skills/</span><ul><li><span class="path">SHAPES.md</span><span class="warn">Changed</span><span class="delta">+40 &minus;6</span></li></ul></li></ul>';
const COL = '<div><h3>Read</h3><p>The API reads the flag.</p></div>';
const COLS = `<div class="cols">${COL.repeat(3)}</div>`;
const mini = (status = 'yes', word = 'Holds', box = '0 0 240 128') => `<div class="case"><p class="${status}">${word}</p><h3>Cache hit</h3><svg class="mini" viewBox="${box}" role="img" aria-label="The API reads Redis."><g class="node chg"><rect x="8" y="40" width="96" height="48"/><text x="20" y="70">Redis</text></g></svg></div>`;
const CASES = `<div class="cases">${mini()}${mini('open', 'Fails')}</div>`;
const WAFFLE = '<div class="waffle" role="img" aria-label="94 of 100 reads hit Redis" data-v="94"></div>';
const STACK = '<div class="stack" role="img" aria-label="Redis serves 94k of 100k reads"><span class="seg key" style="--v:94">Redis 94k</span><span class="seg" style="--v:6">Postgres 6k</span></div>';
const SPARK = '<p class="intro">CI minutes fell from 52 to 11 <svg class="spark" viewBox="0 0 100 24" role="img" aria-label="52, 40, 31, 11"><polyline points="0,2 33,8 66,14 100,22"/></svg></p>';
const FIGURE = '<p class="intro">A miss in <span class="ref" data-ref="redis" tabindex="0">Redis</span> reads Postgres.</p><figure class="scene"><svg viewBox="0 0 960 200" role="img" aria-label="The API asks Redis first."><path class="ann" d="M60 71V96"/><g class="co" transform="translate(60 60)"><circle r="11"/><text>1</text></g><g class="node" data-ref="redis"><rect x="4" y="100" width="196" height="60"/><text x="20" y="137">Redis</text></g></svg><ol class="notes"><li>The miss reads Postgres.</li></ol><figcaption>A miss costs 9 ms. From the cache logs.</figcaption></figure>';

describe('HB the block bank builds', () => {
  test('HB-01 every block of the bank passes the contract, each in a section of its own', () => {
    const blocks = [KV, MATRIX, CHECKS, TL, TERMS, QUOTE, CODE, TREE, COLS, CASES, WAFFLE, STACK, SPARK, FIGURE];
    assert.deepEqual(rulesOf(page(...blocks.map(block => section(block)))), []);
  });

  test('HB-02 a waffle, a stack, or a sparkline counts as the chart a numbers table sits beside', () => {
    const numbers = scroll('<table class="tbl"><tbody><tr><td>Hit</td><td>94</td></tr><tr><td>Miss</td><td>6</td></tr><tr><td>Total</td><td>100</td></tr></tbody></table>', 'Reads');
    [WAFFLE, STACK, SPARK].forEach(chart => assert.deepEqual(rulesOf(page(section(`${chart}${numbers}`))), []));
  });
});

describe('HB the contract refuses a broken block', () => {
  test('HB-03 a matrix names each criterion in a row header', () => {
    assert.deepEqual(rulesOf(page(section(MATRIX.replace('<th scope="row">Retries</th>', '<td>Retries</td>')))), ['hr/matrix']);
  });

  test('HB-04 each check opens with its status word', () => {
    assert.deepEqual(rulesOf(page(section(CHECKS.replace('<span class="yes">Holds</span>', '')))), ['hr/checks']);
    assert.deepEqual(rulesOf(page(section(CHECKS.replace('Holds</span>', '</span>')))), ['hr/status-word']);
  });

  test('HB-05 each timeline event has its time', () => {
    assert.deepEqual(rulesOf(page(section(TL.replace('<span class="when">09:12</span>', '')))), ['hr/tl']);
  });

  test('HB-06 a quote names who said it', () => {
    assert.deepEqual(rulesOf(page(section(QUOTE.replace('<p class="by">Cypress issue 1234</p>', '')))), ['hr/quote']);
  });

  test('HB-07 a code block sits in a keyboard scroll region', () => {
    assert.deepEqual(rulesOf(page(section('<pre class="code"><code>npx cypress run</code></pre>'))), ['hr/scroll']);
  });

  test('HB-08 columns are three or four div panels', () => {
    assert.deepEqual(rulesOf(page(section(`<div class="cols">${COL.repeat(2)}</div>`))), ['hr/cols']);
    assert.deepEqual(rulesOf(page(section(`<div class="cols">${COL.repeat(2)}<p>Loose</p></div>`))), ['hr/cols']);
  });

  test('HB-09 small multiples are two to six cases on one scale, each with its status word', () => {
    assert.deepEqual(rulesOf(page(section(`<div class="cases">${mini()}</div>`))), ['hr/cases']);
    assert.deepEqual(rulesOf(page(section(`<div class="cases">${mini()}${mini('yes', 'Holds', '0 0 300 128')}</div>`))), ['hr/cases']);
    assert.deepEqual(rulesOf(page(section(`<div class="cases">${mini()}${mini().replace('<p class="yes">Holds</p>', '')}</div>`))), ['hr/cases']);
  });

  test('HB-10 a waffle is a whole number of 100 with a sentence for screen readers', () => {
    assert.deepEqual(rulesOf(page(section(WAFFLE.replace('data-v="94"', 'data-v="140"')))), ['hr/waffle']);
    assert.deepEqual(rulesOf(page(section(WAFFLE.replace(' aria-label="94 of 100 reads hit Redis"', '')))), ['hr/waffle']);
  });

  test('HB-11 a stack splits one whole: its parts add to 100 and each names itself', () => {
    assert.deepEqual(rulesOf(page(section(STACK.replace('--v:6', '--v:20')))), ['hr/stack']);
    assert.deepEqual(rulesOf(page(section(STACK.replace('Postgres 6k', '')))), ['hr/stack']);
  });

  test('HB-12 a sparkline carries its values for screen readers', () => {
    assert.deepEqual(rulesOf(page(section(SPARK.replace(' aria-label="52, 40, 31, 11"', '')))), ['hr/spark']);
  });

  test('HB-13 three sections in a row built from the same blocks are refused; a change of block breaks the run', () => {
    assert.deepEqual(rulesOf(page(section(KV), section(KV), section(KV))), ['hr/rhythm']);
    assert.deepEqual(rulesOf(page(section(KV), section(KV), section(TL), section(KV))), []);
  });

  test('HB-14 each numbered callout on a drawing has its note under it', () => {
    assert.deepEqual(rulesOf(page(section(FIGURE.replace('<ol class="notes"><li>The miss reads Postgres.</li></ol>', '')))), ['hr/callouts']);
  });

  test('HB-15 a linked word is reachable by keyboard and points at a part of a figure', () => {
    assert.deepEqual(rulesOf(page(section(FIGURE.replace(' tabindex="0"', '')))), ['hr/ref']);
    assert.deepEqual(rulesOf(page(section(FIGURE.replace('data-ref="redis" tabindex', 'data-ref="pg" tabindex')))), ['hr/ref']);
  });
});

describe('HB the build', () => {
  const build = blocks => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'html-bank-'));
    const [content, out] = [path.join(dir, 'p.content.html'), path.join(dir, 'p.html')];
    fs.writeFileSync(content, page(...blocks.map(block => section(block))));
    const result = spawnSync('node', [path.join(SKILL, 'scripts', 'build-report.js'), content, out], { encoding: 'utf8' });
    const html = result.status === 0 ? fs.readFileSync(out, 'utf8') : '';
    fs.rmSync(dir, { recursive: true, force: true });
    return { result, html };
  };

  test('HB-16 a waffle is drawn as 100 cells, its value of them filled', () => {
    const { result, html } = build([WAFFLE]);

    assert.equal(result.status, 0, result.stderr);
    const cells = /<div class="waffle"[^>]*>([\s\S]*?)<\/div>/.exec(html)[1];
    assert.equal((cells.match(/<i\b/g) ?? []).length, 100);
    assert.equal((cells.match(/<i class="on">/g) ?? []).length, 94);
  });

  test('HB-17 a page of three sections reads without the side rail and its section index', () => {
    assert.doesNotMatch(build([KV, TL, CHECKS]).html, /<aside class="rail"/);
  });
});
