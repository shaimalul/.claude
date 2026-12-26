/**
 * FC: the checks work in a checkout that is not `~/.claude`: a CI runner, a
 * worktree, a clone. There the home folder holds no config, so anything that
 * reads `~/.claude` finds nothing, and Markdown would go unchecked in silence.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../../lib/config-inventory');

describe('FC checks in a checkout outside the home folder', () => {
  let home;
  const answer = expression => {
    const env = { ...process.env, HOME: home, USERPROFILE: home };
    delete env.AGENT_CONFIG_DIR;
    delete env.CLAUDE_CONFIG_DIR;
    const run = spawnSync('node', ['-p', `JSON.stringify(${expression})`], { cwd: CONFIG_DIR, env, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    return JSON.parse(run.stdout);
  };

  before(() => { home = fs.mkdtempSync(path.join(os.tmpdir(), 'empty-home-')); });
  after(() => fs.rmSync(home, { recursive: true, force: true }));

  test('FC-01 lints the Markdown of its own checkout and skips a vendored folder', () => {
    const kinds = answer("['CLAUDE.md', 'skills/tdd/SKILL.md', 'skills/visual-loop/vendor/cook/SKILL.md'].map(file => require('./scripts/lint/file-kinds').kindOf(file))");
    assert.deepEqual(kinds, ['markdown', 'markdown', null]);
    assert.equal(answer("require('./scripts/lint/file-kinds').isVendored('skills/visual-loop/vendor/cook/SKILL.md')"), true);
  });

  test('FC-02 reads the hard rules and the checks of its own checkout', () => {
    assert.ok(answer("require('./scripts/lint/rule-ledger').hardRules().length") > 0);
    assert.equal(answer("require('./scripts/lint/rule-ledger').checkExists('REF-01')"), true);
  });
});
