/**
 * WR pr-description: collect-changes.sh finds the parent branch and prints only the
 * branch's own commits; check-pr-body.js holds a PR body to the skill's format.
 */

const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SCRIPTS = path.join(__dirname, '..', '..', '..', 'skills', 'pr-description', 'scripts');
const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };

let repo;
const git = (...args) => spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, env: ENV, encoding: 'utf8' });
const commit = subject => {
  const file = `${subject.replace(/\W+/g, '-')}.txt`;
  fs.writeFileSync(path.join(repo, file), `${subject}\n`);
  git('add', file);
  git('commit', '-q', '-m', subject);
};
const collect = (...args) => spawnSync('bash', [path.join(SCRIPTS, 'collect-changes.sh'), ...args], { cwd: repo, env: ENV, encoding: 'utf8' });

describe('WR pr-description collect-changes.sh', () => {
  before(() => {
    repo = fs.mkdtempSync(path.join(__dirname, '.writing-scratch-'));
    git('init', '-q', '-b', 'main');
    commit('chore: start');
    git('checkout', '-q', '-b', 'feat/parent');
    commit('feat: parent work');
    git('checkout', '-q', '-b', 'feat/child');
    commit('feat: child work');
  });

  after(() => fs.rmSync(repo, { recursive: true, force: true }));

  test('a stacked branch reports its parent branch and only its own commits', () => {
    const result = collect();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^Base branch: feat\/parent$/m);
    assert.match(result.stdout, /feat: child work/);
    assert.doesNotMatch(result.stdout, /feat: parent work/);
  });

  test('a branch off the trunk reports main', () => {
    git('checkout', '-q', 'feat/parent');
    const result = collect();
    git('checkout', '-q', 'feat/child');
    assert.match(result.stdout, /^Base branch: main$/m);
    assert.match(result.stdout, /feat: parent work/);
  });

  test('a base the user names replaces the detected one', () => {
    const result = collect('main');
    assert.match(result.stdout, /^Base branch: main$/m);
    assert.match(result.stdout, /feat: child work/);
    assert.match(result.stdout, /feat: parent work/);
  });

  test('a detached HEAD stops with the fix', () => {
    git('checkout', '-q', '--detach');
    const result = collect();
    git('checkout', '-q', 'feat/child');
    assert.equal(result.status, 1);
    assert.match(result.stdout + result.stderr, /detached HEAD/);
  });
});

const { checkPrBody } = require(path.join(SCRIPTS, 'check-pr-body'));
const bodyRules = lines => checkPrBody(lines.join('\n')).map(problem => `${problem.line} ${problem.ruleId}`);
const GOOD = [
  '## What', '- Added a shared `ErrorBoundary` to `ui-components`.', '',
  '## Why', 'A render failure showed a blank screen.', '',
  '## How', 'The fallback sits outside the failing app tree.', '',
  '## Testing', '`npm test -- ui-components`: passed.',
];

describe('WR pr-description check-pr-body.js', () => {
  test('passes a body in the format, with or without the breaking-changes section', () => {
    assert.deepEqual(bodyRules(GOOD), []);
    assert.deepEqual(bodyRules([...GOOD, '', '## Breaking changes / Migration', 'Rename `onError` to `onFail`.']), []);
  });

  test('flags a missing, out-of-order, or unknown section', () => {
    const swapped = ['## Why', 'x.', '## What', 'y.', '## Testing', 'Not run.', '## Notes', 'z.'];
    assert.deepEqual(bodyRules(swapped), ['1 pr/sections', '3 pr/sections', '7 pr/sections']);
  });

  test('flags an empty section, an empty bullet, a template placeholder, and diff stats', () => {
    const body = ['## What', '-', '', '## Why', '[The problem or request this change addresses.]', '## How', 'Moved it.', ' 3 files changed, 40 insertions(+)', '## Testing', 'Not run.'];
    assert.deepEqual(bodyRules(body), ['1 pr/empty-section', '2 pr/empty-bullet', '5 pr/placeholder', '8 pr/stats']);
  });

  test('flags a Testing section with no command and no word that tests were not run', () => {
    const body = [...GOOD.slice(0, -1), 'All tests pass and everything works.'];
    assert.deepEqual(bodyRules(body), ['11 pr/testing-evidence']);
  });

  test('runs the text-writer-base voice checks on the prose, not on code or HTML comments', () => {
    const body = [...GOOD.slice(0, 2), 'We leverage the cache.', '<!-- utilize the template -->', ...GOOD.slice(2)];
    assert.deepEqual(bodyRules(body), ['3 tw/word-swap']);
  });
});
