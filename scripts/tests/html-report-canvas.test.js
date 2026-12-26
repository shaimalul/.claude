/**
 * CV: html-report's canvas figure. A <figure class="canvas"> names a scene file beside the fragment;
 * the build validates the scene with the vendored architecture-canvas validator and embeds the viewer
 * in the page, offline and in the house look. A broken, missing, or wrongly sized scene is refused.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'html-report', 'scripts', 'build-report.js');

/** A valid scene of n boxes, four to a row in one band; `overlap` stacks the second box on the first */
function scene(n, { overlap = false } = {}) {
  const rows = Math.ceil(n / 4);
  const bandH = 60 + rows * 110 + 36;
  const boxes = Array.from({ length: n }, (_, i) => {
    const x = overlap && i === 1 ? 200 : 200 + (i % 4) * 300;
    const y = 260 + Math.floor(i / 4) * 110;
    return `{ id: 'b${i}', plane: 'a', band: 'band-a', x: ${x}, y: ${y}, w: 280, h: 80, r: 10, name: 'Box ${i}', about: 'Box ${i} does one thing.', texts: [['bl', ${x + 24}, ${y + 28}, 'Box ${i}'], ['bs', ${x + 24}, ${y + 50}, 'one fact']] }`;
  });
  return [
    `const W = 1480, H = ${200 + bandH + 80};`,
    "const PLANES = { a: { c: '#94A3B8', label: 'Layer A' } };",
    `const BANDS = [{ id: 'band-a', plane: 'a', x: 160, y: 200, w: 1260, h: ${bandH}, alpha: 0.5, hdr: { x: 184, y: 230, t: 'LAYER A' } }];`,
    `const BOXES = [${boxes.join(',\n')}];`,
    "const EDGES = [{ from: 'b0', to: 'b1', pts: [[480, 300], [494, 300]] }];",
    "const TEXTS = []; const SWATCHES = []; const CHIPS = [];",
  ].join('\n');
}

const FIGURE = '<figure class="canvas" data-scene="arch.scene.js" data-title="Admin: client to DB"><figcaption>Every request crosses six layers. From server routes.rb.</figcaption></figure>';
const fragment = figure => [
  '<!--title: Map: admin -->',
  '<main><section class="lead"><div class="w"><h1><span class="ln"><span>The map has six layers.</span></span></h1></div></section>',
  `<section><div class="w"><h2>Requests cross six layers</h2>\n${figure}\n</div></section></main>`,
].join('\n');

let dir;
const write = (name, text) => fs.writeFileSync(path.join(dir, name), text);
const build = () => spawnSync('node', [SCRIPT, path.join(dir, 'map.content.html'), path.join(dir, 'map.html')], { encoding: 'utf8' });
const page = () => fs.readFileSync(path.join(dir, 'map.html'), 'utf8');

describe('CV canvas figure', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'html-canvas-'));
    write('map.content.html', fragment(FIGURE));
    write('arch.scene.js', scene(14));
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('CV-01 a canvas of 14 boxes builds into the page as a sandboxed viewer that loads nothing from outside', () => {
    const result = build();

    assert.equal(result.status, 0, result.stderr);
    const html = page();
    const frame = /<iframe\b[^>]*>/.exec(html)?.[0] || '';
    assert.match(frame, /\bsandbox="allow-scripts"/);
    assert.match(frame, /\btitle="Admin: client to DB"/);
    assert.match(frame, /\bsrcdoc="/);
    assert.ok(html.includes('Box 13'), 'the scene is inside the page');
    assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
    assert.match(html, /Geist Mono/);
    assert.match(html, /data-act="fullscreen"/);
    assert.match(html, /try \{ history\.replaceState/, 'a sandboxed frame cannot write its view into the address');
    assert.match(html, /addEventListener\('resize', \(\) => fit\(false\), \{ once: true \}\)/, 'the first fit repeats once the frame is laid out');
  });

  test('CV-02 a canvas whose scene is missing, or outside the fragment folder, is refused', () => {
    fs.rmSync(path.join(dir, 'arch.scene.js'));
    assert.match(build().stderr, /FAIL hr\/canvas /);

    write('arch.scene.js', scene(14));
    write('map.content.html', fragment(FIGURE.replace('arch.scene.js', '../arch.scene.js')));
    assert.match(build().stderr, /FAIL hr\/canvas /);
  });

  test('CV-03 a canvas with no title or no caption is refused', () => {
    write('map.content.html', fragment(FIGURE.replace(' data-title="Admin: client to DB"', '')));
    assert.match(build().stderr, /FAIL hr\/canvas /);

    write('map.content.html', fragment(FIGURE.replace(/<figcaption>.*<\/figcaption>/, '')));
    assert.match(build().stderr, /FAIL hr\/canvas /);
  });

  test('CV-04 a scene the validator rejects fails the build with the validator message', () => {
    write('arch.scene.js', scene(14, { overlap: true }));

    const result = build();

    assert.equal(result.status, 1);
    assert.match(result.stderr, /FAIL hr\/canvas-scene .*boxes "b0" and "b1" overlap/);
  });

  test('CV-05 a canvas of 12 boxes or fewer is an ordinary figure, and over 30 is two maps', () => {
    write('arch.scene.js', scene(12));
    assert.match(build().stderr, /FAIL hr\/canvas-size /);

    write('arch.scene.js', scene(31));
    assert.match(build().stderr, /FAIL hr\/canvas-size /);
  });
});
