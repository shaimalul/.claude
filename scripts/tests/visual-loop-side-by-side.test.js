/**
 * VL: visual-loop's side-by-side.mjs writes one HTML page that pairs each
 * reference with its render (reference left, render right, one row per shot),
 * so a browser screenshot of the page is the comparison image critics see.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'visual-loop', 'scripts', 'side-by-side.mjs');

let dir;
const file = name => path.join(dir, name);
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });

describe('VL side-by-side page', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-'));
    fs.mkdirSync(file('refs'));
    fs.mkdirSync(file('stills'));
    for (const name of ['refs/R01.png', 'stills/R01.png', 'refs/R02.png', 'stills/R02.png']) fs.writeFileSync(file(name), 'png');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('VL-01 pairs each reference with its render, reference first, in one row per shot', () => {
    const result = run('--out', 'compare/r01.html', 'refs/R01.png', 'stills/R01.png', 'refs/R02.png', 'stills/R02.png');
    assert.equal(result.status, 0, result.stderr);
    const page = fs.readFileSync(file('compare/r01.html'), 'utf8');
    const sources = [...page.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(sources, ['../refs/R01.png', '../stills/R01.png', '../refs/R02.png', '../stills/R02.png']);
    assert.equal(page.match(/class="pair"/g).length, 2);
    assert.match(result.stdout, /2 rows/);
  });

  test('VL-02 fits every cell into the same box without stretching', () => {
    run('--out', 'c.html', '--height', '400', '--aspect', '4:3', 'refs/R01.png', 'stills/R01.png');
    const page = fs.readFileSync(file('c.html'), 'utf8');
    assert.match(page, /height:\s*400px/);
    assert.match(page, /aspect-ratio:\s*4\s*\/\s*3/);
    assert.match(page, /object-fit:\s*contain/);
  });

  test('VL-03 refuses an odd number of images, a missing file, or no --out', () => {
    assert.equal(run('--out', 'c.html', 'refs/R01.png').status, 1);
    assert.match(run('--out', 'c.html', 'refs/R01.png', 'stills/none.png').stderr, /not a file: stills\/none\.png/);
    assert.match(run('refs/R01.png', 'stills/R01.png').stderr, /missing --out/);
  });

  test('VL-04 escapes a file name so it cannot break out of the page', () => {
    fs.writeFileSync(file('refs/a"b<c>.png'), 'png');
    run('--out', 'c.html', 'refs/a"b<c>.png', 'stills/R01.png');
    const page = fs.readFileSync(file('c.html'), 'utf8');
    assert.doesNotMatch(page, /a"b<c>/);
  });
});
