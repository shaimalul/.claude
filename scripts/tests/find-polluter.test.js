/**
 * FP: find-bug's find-polluter.sh names the test file that breaks another when
 * they run together, and says so when the target fails alone or nothing pollutes it.
 *
 * The fixture suite is shell files sharing state through one file on disk, run
 * by a runner that executes its arguments in order, as a serial test runner does.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'find-bug', 'scripts', 'find-polluter.sh');
const RUNNER = 'for f in "$@"; do sh "$f" || exit 1; done\n';
const PASSES = 'exit 0\n';
const POLLUTES = 'touch shared-state\n';
const BREAKS_ON_STATE = 'test ! -e shared-state\n';

let dir;

const writeSuite = files => {
  fs.writeFileSync(path.join(dir, 'run.sh'), RUNNER);
  Object.entries(files).forEach(([name, body]) => fs.writeFileSync(path.join(dir, name), body));
};

const findPolluter = (...args) => spawnSync('bash', [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });

describe('FP find-polluter.sh', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'find-polluter-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('FP-01 names the file that breaks the target when run before it', () => {
    writeSuite({ 'a.test.sh': PASSES, 'b.test.sh': POLLUTES, 'c.test.sh': PASSES, 'target.test.sh': BREAKS_ON_STATE });

    const result = findPolluter('target.test.sh', 'sh run.sh', 'a.test.sh', 'b.test.sh', 'c.test.sh');

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /POLLUTER: b\.test\.sh/);
  });

  test('FP-02 exits 1 when no candidate breaks the target', () => {
    writeSuite({ 'a.test.sh': PASSES, 'c.test.sh': PASSES, 'target.test.sh': BREAKS_ON_STATE });

    const result = findPolluter('target.test.sh', 'sh run.sh', 'a.test.sh', 'c.test.sh');

    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout, /POLLUTER/);
  });

  test('FP-03 exits 2 when the target already fails alone, so it is not pollution', () => {
    writeSuite({ 'a.test.sh': PASSES, 'target.test.sh': 'exit 1\n' });

    const result = findPolluter('target.test.sh', 'sh run.sh', 'a.test.sh');

    assert.equal(result.status, 2);
    assert.match(result.stderr, /fails on its own/);
  });

  test('FP-04 skips the target when it is listed among the candidates', () => {
    writeSuite({ 'a.test.sh': PASSES, 'target.test.sh': BREAKS_ON_STATE });

    const result = findPolluter('target.test.sh', 'sh run.sh', 'target.test.sh', 'a.test.sh');

    assert.equal(result.status, 1);
  });

  test('FP-05 prints usage and exits 64 without a target and a runner', () => {
    const result = findPolluter('target.test.sh');

    assert.equal(result.status, 64);
    assert.match(result.stderr, /Usage/);
  });

  test('FP-06 exits 1 cleanly when the repo tracks no other test file', () => {
    writeSuite({ 'target.test.sh': BREAKS_ON_STATE });
    spawnSync('git', ['init', '-q'], { cwd: dir });

    const result = spawnSync('/bin/bash', [SCRIPT, 'target.test.sh', 'sh run.sh'], { cwd: dir, encoding: 'utf8' });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /0 checked/);
  });
});
