/**
 * BP: review's build-agent-prompt.js writes one complete prompt file per review agent,
 * from the review templates and the review-base sources, so no run retypes them.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'review', 'scripts', 'build-agent-prompt.js');

let assets;

const writeEnv = values => {
  const env = path.join(assets, 'review.env');
  fs.writeFileSync(env, Object.entries({ ASSETS_DIR: assets, ...values }).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n');
  return env;
};
const localEnv = () => {
  fs.writeFileSync(path.join(assets, 'diff.patch'), '+x\n');
  fs.writeFileSync(path.join(assets, 'commits.txt'), 'abc1234 feat: cart\n');
  return writeEnv({ MODE: 'local', DIFF_FILE: path.join(assets, 'diff.patch'), COMMITS_FILE: path.join(assets, 'commits.txt') });
};
const githubEnv = () => {
  fs.mkdirSync(path.join(assets, 'diffs'));
  fs.writeFileSync(path.join(assets, 'pr_commits.txt'), 'abc1234 feat: cart\n');
  return writeEnv({
    MODE: 'github',
    DIFFS_DIR: path.join(assets, 'diffs'),
    FILES_DIR: path.join(assets, 'files'),
    DESCRIPTION_FILE: path.join(assets, 'pr_description.txt'),
    DISCUSSIONS_SUMMARY: path.join(assets, 'existing_discussions_summary.txt'),
    COMMITS_FILE: path.join(assets, 'pr_commits.txt'),
  });
};
const memoryRoot = () => path.join(assets, 'memory');
const build = (env, agent, ...files) => {
  const result = spawnSync('node', [SCRIPT, env, agent, ...files], { encoding: 'utf8', env: { ...process.env, AGENT_MEMORY_ROOT: memoryRoot() } });
  const file = path.join(assets, `prompt-${agent}.md`);
  return { ...result, prompt: fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '' };
};

describe('BP build-agent-prompt.js', () => {
  beforeEach(() => {
    assets = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-prompt-'));
  });

  afterEach(() => {
    fs.rmSync(assets, { recursive: true, force: true });
  });

  test('BP-00 an agent gets the notes it left in earlier reviews of this repo, and only its own', () => {
    const env = localEnv();
    fs.appendFileSync(env, "NAME='shop'\n");
    fs.mkdirSync(path.join(memoryRoot(), 'shop'), { recursive: true });
    fs.writeFileSync(path.join(memoryRoot(), 'shop', 'security-agent.md'), '\n- requireUser guards every /orders route\n');

    assert.match(build(env, 'security-agent').prompt, /YOUR NOTES FROM EARLIER REVIEWS[\s\S]*requireUser guards every \/orders route/);
    assert.doesNotMatch(build(env, 'backend-agent').prompt, /EARLIER REVIEWS/);
  });

  test('BP-01 a local Standards prompt carries the diff path, focus, pillars, smells, and output format', () => {
    const result = build(localEnv(), 'security-agent');

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /prompt-security-agent\.md/);
    assert.ok(result.prompt.includes(path.join(assets, 'diff.patch')));
    assert.match(result.prompt, /OWASP Top 10/);
    assert.match(result.prompt, /SSOT violations are ALWAYS `\[Blocker\]`/);
    assert.match(result.prompt, /\| Feature Envy +\|/);
    assert.match(result.prompt, /OUTPUT FORMAT - Return findings as JSON array/);
    assert.match(result.prompt, /COMMENT STYLE:[\s\S]*Raise the issue, not the fix/);
    assert.match(result.prompt, /Do not invoke \/review or spawn additional agents/);
    assert.doesNotMatch(result.prompt, /\{\{|EXISTING DISCUSSIONS/);
  });

  test('BP-02 a GitHub prompt scopes the diffs to the given files and points at the PR context', () => {
    const result = build(githubEnv(), 'frontend-agent', 'src/Cart.tsx');

    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.prompt.includes(path.join(assets, 'diffs', 'src_Cart.tsx.diff')));
    assert.ok(result.prompt.includes(path.join(assets, 'pr_description.txt')));
    assert.ok(result.prompt.includes(path.join(assets, 'existing_discussions_summary.txt')));
    assert.match(result.prompt, /EXISTING DISCUSSIONS/);
    assert.match(result.prompt, /React patterns/);
  });

  test('BP-03 an agent gets only its own additions', () => {
    const env = localEnv();

    assert.match(build(env, 'architect-agent').prompt, /missing test coverage on critical paths/);
    assert.doesNotMatch(build(env, 'security-agent').prompt, /missing test coverage on critical paths/);
  });

  test('BP-04 the test auditor loads review-test for its test files instead of a focus list', () => {
    const result = build(localEnv(), 'test-auditor', 'src/cart.test.ts');

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.prompt, /Load `review-test` and follow its Inside `\/review` section/);
    assert.match(result.prompt, /src\/cart\.test\.ts/);
  });

  test('BP-05 the Spec prompt carries the spec and commits, and no Standards material', () => {
    const env = localEnv();
    fs.writeFileSync(path.join(assets, 'spec.md'), 'Users can see their order history.\n');

    const result = build(env, 'spec-agent');

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.prompt, /Users can see their order history\./);
    assert.match(result.prompt, /abc1234 feat: cart/);
    assert.match(result.prompt, /Judge the diff against the spec ONLY/);
    assert.doesNotMatch(result.prompt, /\| Feature Envy +\||SMELL BASELINE|\{\{/);
  });

  test('BP-06 the Spec prompt refuses to build without a spec, so the Spec agent is skipped', () => {
    const result = build(localEnv(), 'spec-agent');

    assert.equal(result.status, 2);
    assert.match(result.stderr, /spec\.md/);
  });

  test('BP-07 standards sources are listed when Phase 2 found some', () => {
    const env = localEnv();
    fs.writeFileSync(path.join(assets, 'standards_sources.txt'), 'AGENTS.md\nCONTRIBUTING.md\n');

    assert.match(build(env, 'backend-agent').prompt, /AGENTS\.md\n- CONTRIBUTING\.md/);
  });

  test('BP-09 the review context the user typed reaches every agent, and is left out when there is none', () => {
    const env = localEnv();
    fs.appendFileSync(env, "CONTEXT='Check auto-update in every client'\n");
    fs.writeFileSync(path.join(assets, 'spec.md'), 'Users can see their order history.\n');

    assert.match(build(env, 'architect-agent').prompt, /REVIEW CONTEXT[\s\S]*Check auto-update in every client/);
    assert.match(build(env, 'spec-agent').prompt, /REVIEW CONTEXT[\s\S]*Check auto-update in every client/);
    assert.doesNotMatch(build(localEnv(), 'architect-agent').prompt, /REVIEW CONTEXT/);
  });

  test('BP-10 --all routes the changed files and builds every prompt, the Spec one included, with the agent type to spawn', () => {
    const env = localEnv();
    fs.writeFileSync(path.join(assets, 'changed.txt'), 'src/Cart.tsx\nsrc/cart.test.ts\n');
    fs.appendFileSync(env, `CHANGED_FILES_FILE='${path.join(assets, 'changed.txt')}'\n`);
    fs.writeFileSync(path.join(assets, 'spec.md'), 'Users can see their order history.\n');

    const result = spawnSync('node', [SCRIPT, env, '--all'], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr);
    const lines = result.stdout.trim().split('\n').map(line => line.split('\t'));
    const types = Object.fromEntries(lines.map(([file, type]) => [path.basename(file), type]));
    assert.deepEqual(types, {
      'prompt-security-agent.md': 'security-agent',
      'prompt-architect-agent.md': 'architect-agent',
      'prompt-bug-finder-agent.md': 'bug-finder-agent',
      'prompt-frontend-agent.md': 'frontend-agent',
      'prompt-ux-agent.md': 'ux-agent',
      'prompt-test-auditor.md': 'general-purpose',
      'prompt-spec-agent.md': 'general-purpose',
    });
    const frontend = fs.readFileSync(path.join(assets, 'prompt-frontend-agent.md'), 'utf8');
    assert.match(frontend, /Your files \(review only their hunks\):\n- src\/Cart\.tsx\n/);
    assert.doesNotMatch(frontend, /cart\.test\.ts/);
  });

  test('BP-08 an agent with no focus section still gets a complete prompt', () => {
    const result = build(localEnv(), 'devops-agent');

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.prompt, /OUTPUT FORMAT - Return findings as JSON array/);
    assert.doesNotMatch(result.prompt, /\{\{/);
  });
});
