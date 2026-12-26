/**
 * HR: html-report's build-report.js turns a content fragment into one self-contained page:
 * styles, fonts and motion are inlined, nothing loads from outside, and a fragment that
 * breaks the page contract is refused with the fix.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'html-report', 'scripts', 'build-report.js');
const CONTENT = [
  '<!--title: Review: pin Chrome -->',
  '<main><section class="lead"><div class="w">',
  '<h1><span class="ln"><span>The pin works.</span></span></h1>',
  '<p class="lede">See <a href="https://example.com/issue/1">the issue</a>.</p>',
  '</div></section></main>',
].join('\n');

const NUMBERS = [['Baseline', '52 min', '61%'], ['Cache', '11 min', '+12.5%'], ['Affected', '9 min', '(1,204)']];
const WORDS = [['Lint', 'Holds', 'Run logs'], ['Cache', 'Holds', 'Nx report'], ['Types', 'Not checked', 'Not run']];
const table = rows => [
  '<div class="scroll" role="region" aria-label="Runs" tabindex="0"><table class="tbl">',
  '<thead><tr><th>Setup</th><th>Median</th><th>Change</th></tr></thead><tbody>',
  ...rows.map(cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`),
  '</tbody></table></div>',
].join('\n');
const CHART = '<figure class="scene"><svg viewBox="0 0 960 200" role="img" aria-label="Median CI minutes per setup."><rect x="80" y="40" width="72" height="160"/></svg><figcaption>CI run logs.</figcaption></figure>';
const withSection = blocks => CONTENT.replace('</main>', `<section><div class="w"><h2>Median CI minutes drop to 11</h2>\n${blocks}\n</div></section></main>`);

let dir;
let content;
let out;
const build = (...args) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
const write = text => fs.writeFileSync(content, text);

describe('HR build-report.js', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'html-report-'));
    content = path.join(dir, 'review.content.html');
    out = path.join(dir, 'review.html');
    write(CONTENT);
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('HR-01 a valid fragment becomes one page that carries its content and title', () => {
    const result = build(content, out);

    assert.equal(result.status, 0, result.stderr);
    const page = fs.readFileSync(out, 'utf8');
    assert.match(page, /<title>Review: pin Chrome<\/title>/);
    assert.ok(page.includes('The pin works.'));
    assert.ok(result.stdout.includes(out));
  });

  test('HR-02 the page loads nothing from outside: styles, fonts and motion are inside it', () => {
    build(content, out);

    const page = fs.readFileSync(out, 'utf8');
    assert.doesNotMatch(page, /<link\b|<script[^>]+\bsrc=|url\(\s*["']?https?:/i);
    const faces = [...page.matchAll(/@font-face\{font-family:"([^"]+)";[^}]*data:font\/woff2;base64,/g)].map(([, family]) => family);
    assert.deepEqual(faces.sort(), ['Archivo', 'Geist', 'Geist Mono']);
    assert.match(page, /<script>\n[^<]*IntersectionObserver/);
  });

  test('HR-07 a page of four sections gets an empty side rail before main, for the script to fill with the facts and the section index', () => {
    const headings = ['Lint holds on every file', 'The cache halves the minutes', 'Types were not checked', 'Two specs still fail'];
    write(headings.reduce((text, heading) => text.replace('</main>', `<section><div class="w"><h2>${heading}</h2></div></section></main>`), CONTENT));

    build(content, out);

    const page = fs.readFileSync(out, 'utf8');
    assert.match(page, /<aside class="rail" aria-label="On this page"><\/aside>\s*<main>/);
  });

  test('HR-03 a fragment with no title comment is refused, with the line to add', () => {
    write(CONTENT.replace('<!--title: Review: pin Chrome -->\n', ''));

    const result = build(content, out);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /<!--title:/);
    assert.equal(fs.existsSync(out), false);
  });

  test('HR-04 a fragment that loads an outside file is refused and the URL is named', () => {
    write(`${CONTENT}\n<img src="https://cdn.example.com/chart.png" alt="chart">`);

    const result = build(content, out);

    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes('https://cdn.example.com/chart.png'));
    assert.equal(fs.existsSync(out), false);
  });

  test('HR-05 a fragment without exactly one h1 is refused, since the headline is the answer', () => {
    write(CONTENT.replace(/<h1>.*<\/h1>\n/, ''));

    const result = build(content, out);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /h1/);
  });

  test('HR-06 a call without both paths is a usage error', () => {
    const result = build(content);

    assert.equal(result.status, 64);
    assert.match(result.stderr, /Usage/);
  });

  test('HR-08 a table of numbers to compare, with no chart in its section, is refused with the fix', () => {
    write(withSection(table(NUMBERS)));

    const result = build(content, out);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /FAIL hr\/chart .*chart.*<details>/);
  });

  test('HR-14 a figure placed straight in a split, which drops its panel, is refused with the fix', () => {
    write(withSection(`<div class="split">${CHART}${CHART}</div>`));

    const result = build(content, out);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /FAIL hr\/split .*<div>/);
  });

  test('HR-16 a loose <p> or <h3> straight in a section, which gets no house spacing, is refused with the fix', () => {
    write(withSection(`${CHART}\n<h3>The minutes by setup</h3>\n<p>Put together: the cache halves the minutes.</p>`));

    const result = build(content, out);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /FAIL hr\/loose-text .*\.aside.*\.box/);
  });

  test('HR-18 the footer keeps its bare <p>: only a section column is checked for loose text', () => {
    write(CONTENT.replace('</main>', '</main>\n<footer class="foot"><div class="w"><p>Written by the agent.</p></div></footer>'));

    const result = build(content, out);

    assert.equal(result.status, 0, result.stderr);
  });

  test('HR-19 built CSS styles <details> panels and avoids CSS grid on ol.list li so inline tags stay in the text column', () => {
    build(content, out);

    const page = fs.readFileSync(out, 'utf8');
    assert.match(page, /details>summary\{/);
    assert.match(page, /details>p\{/);
    assert.doesNotMatch(page, /ol\.list li\{[^}]*display:\s*grid/);
  });

  [
    ['HR-09 the numbers table inside a <details> builds', `<details><summary>The numbers</summary>\n${table(NUMBERS)}\n</details>`],
    ['HR-10 the numbers table in a section that draws them in an svg chart builds', `${CHART}\n${table(NUMBERS)}`],
    ['HR-11 a table of words builds', table(WORDS)],
    ['HR-12 a numbers table of two rows builds', table(NUMBERS.slice(0, 2))],
    ['HR-13 a table of dates builds', table(NUMBERS.map(([name], day) => [name, `2026-12-0${day + 1}`, `2026-12-0${day + 4}`]))],
    ['HR-15 a split whose sides are div panels, each holding a figure, builds', `<div class="split"><div><h3>Before</h3>${CHART}</div><div><h3>After</h3>${CHART}</div></div>`],
    ['HR-17 text in house blocks builds: an aside, and an h3 and p inside a box', `${CHART}\n<p class="aside">From the CI logs.</p>\n<div class="box"><h3>Put together</h3><p>The cache halves the minutes.</p></div>`],
  ].forEach(([name, blocks]) => test(name, () => {
    write(withSection(blocks));

    const result = build(content, out);

    assert.equal(result.status, 0, result.stderr);
  }));
});
