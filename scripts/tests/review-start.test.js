/**
 * RS: review-base's start-review.sh runs Step A (mode), the Fixed Point, and Step B
 * (get changes) in one call, and leaves every value later steps need in the env file.
 * GitHub mode runs against a fake `gh` on PATH, so no test touches the network.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');
const { writeFakeGh } = require('./fixtures/fake-gh');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'review-base', 'scripts', 'start-review.sh');

let root;
let repo;

const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
const write = (file, body) => {
  fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  fs.writeFileSync(path.join(repo, file), body);
};
const start = (args, extraEnv = {}) =>
  spawnSync('bash', [SCRIPT, ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, REVIEW_ASSETS_ROOT: path.join(root, 'assets'), ...extraEnv },
  });
const envOf = result => /REVIEW_ENV=(.+)/.exec(result.stdout)?.[1];
const readEnv = (envFile, key) => execFileSync('bash', ['-c', `. "$1"; printf '%s' "\${${key}}"`, '_', envFile], { encoding: 'utf8' });

describe('RS start-review.sh', () => {
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'start-review-'));
    repo = path.join(root, 'repo');
    fs.mkdirSync(repo);
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    write('src/a.ts', 'export const a = 1;\n');
    git('add', '.');
    git('commit', '-qm', 'base');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('RS-01b in a repo with no commits yet, every file is the change', () => {
    fs.rmSync(path.join(repo, '.git'), { recursive: true, force: true });
    git('init', '-q', '-b', 'main');

    const result = start([]);

    assert.equal(result.status, 0, result.stdout + result.stderr);
    const envFile = envOf(result);
    assert.equal(fs.readFileSync(readEnv(envFile, 'CHANGED_FILES_FILE'), 'utf8').trim(), 'src/a.ts');
    assert.equal(fs.readFileSync(readEnv(envFile, 'COMMITS_FILE'), 'utf8'), '');
  });

  test('RS-01 local mode: committed and untracked changes land in the diff and the changed-file list', () => {
    git('checkout', '-qb', 'feat/x');
    write('src/a.ts', 'export const a = 2;\n');
    git('commit', '-qam', 'change a');
    write('src/new.ts', 'export const n = 1;\n');

    const result = start([]);
    const envFile = envOf(result);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(readEnv(envFile, 'MODE'), 'local');
    assert.equal(readEnv(envFile, 'FIXED_POINT'), git('rev-parse', 'main'));
    const diff = fs.readFileSync(readEnv(envFile, 'DIFF_FILE'), 'utf8');
    assert.match(diff, /\+export const a = 2;/);
    assert.match(diff, /\+export const n = 1;/);
    assert.deepEqual(fs.readFileSync(readEnv(envFile, 'CHANGED_FILES_FILE'), 'utf8').trim().split('\n'), ['src/a.ts', 'src/new.ts']);
    assert.match(fs.readFileSync(readEnv(envFile, 'COMMITS_FILE'), 'utf8'), /change a/);
  });

  test('RS-02 local mode: a fixed-point=<sha> token wins, and the context survives quoting', () => {
    const base = git('rev-parse', 'HEAD');
    write('src/a.ts', 'export const a = 3;\n');
    git('commit', '-qam', 'more');
    const context = `fixed-point=${base} focus on "auth" and $HOME`;

    const result = start(context.split(' '));
    const envFile = envOf(result);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(readEnv(envFile, 'FIXED_POINT'), base);
    assert.equal(readEnv(envFile, 'CONTEXT'), context);
  });

  test('RS-03 local mode: an empty diff is a hard stop', () => {
    const result = start([]);

    assert.equal(result.status, 1);
    assert.match(result.stdout + result.stderr, /STOP: no changes since/);
  });

  test('RS-04 local mode: a fixed point that does not resolve is a hard stop', () => {
    write('src/a.ts', 'export const a = 4;\n');

    const result = start(['fixed-point=deadbeefdeadbeef']);

    assert.equal(result.status, 1);
    assert.match(result.stdout + result.stderr, /STOP: fixed point does not resolve/);
  });

  for (const committed of [false, true]) {
    test(`RS-0${committed ? 9 : 8} local mode: a snapshot fixed point keeps the work it holds out of the review (phase work ${committed ? 'committed' : 'uncommitted'})`, () => {
      write('src/a.ts', 'export const a = 5;\n');
      write('src/old.ts', 'export const old = 1;\n');
      const tree = execFileSync('bash', [path.join(CONFIG_DIR, 'skills', 'quality-gate', 'scripts', 'worktree-tree.sh')], { cwd: repo, encoding: 'utf8' }).trim();
      const snapshot = git('commit-tree', tree, '-p', 'HEAD', '-m', 'snapshot');
      write('src/new.ts', 'export const n = 1;\n');
      if (committed) {
        git('add', '-A');
        git('commit', '-qm', 'phase and earlier work together');
      }

      const result = start([`fixed-point=${snapshot}`]);
      const envFile = envOf(result);

      assert.equal(result.status, 0, result.stdout + result.stderr);
      const diff = fs.readFileSync(readEnv(envFile, 'DIFF_FILE'), 'utf8');
      assert.match(diff, /\+export const n = 1;/);
      assert.doesNotMatch(diff, /old|a = 5/);
      assert.deepEqual(fs.readFileSync(readEnv(envFile, 'CHANGED_FILES_FILE'), 'utf8').trim().split('\n'), ['src/new.ts']);
    });
  }

  test('RS-05 GitHub mode: fetches the PR, splits the diff per file, and indexes discussions', () => {
    const bin = writeFakeGh(root);

    const result = start(['https://github.com/acme/shop/pull/7', 'check', 'the', 'cart'], { PATH: `${bin}:${process.env.PATH}` });
    const envFile = envOf(result);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(readEnv(envFile, 'MODE'), 'github');
    assert.equal(readEnv(envFile, 'CONTEXT'), 'check the cart');
    assert.equal(readEnv(envFile, 'HEAD_SHA'), 'headsha1');
    const assets = readEnv(envFile, 'ASSETS_DIR');
    assert.match(fs.readFileSync(path.join(assets, 'diffs', 'src_cart.ts.diff'), 'utf8'), /\+const total = 1;/);
    assert.equal(fs.readFileSync(path.join(assets, 'files', 'src_cart.ts.content'), 'utf8'), 'const total = 1;\n');
    assert.match(fs.readFileSync(readEnv(envFile, 'DISCUSSIONS_SUMMARY'), 'utf8'), /\[OPEN\] @lint-bot \(src\/cart\.ts:1\)/);
    assert.match(fs.readFileSync(readEnv(envFile, 'COMMITS_FILE'), 'utf8'), /abc1234 feat: cart/);
    assert.deepEqual(fs.readFileSync(readEnv(envFile, 'CHANGED_FILES_FILE'), 'utf8').trim().split('\n'), ['src/cart.ts']);
  });

  test('RS-07 GitHub mode: warns about a recent review of the same PR, not of the same number in another repo', () => {
    const bin = writeFakeGh(root);
    const assetsRoot = path.join(root, 'assets');
    const earlier = (dir, repoName) => {
      fs.mkdirSync(path.join(assetsRoot, dir), { recursive: true });
      fs.writeFileSync(path.join(assetsRoot, dir, 'review.env'), `REPO='${repoName}'\n`);
    };
    earlier('pr_7_20260101_100000', 'acme/shop');
    earlier('pr_7_20260101_100500', 'acme/other');

    const result = start(['https://github.com/acme/shop/pull/7'], { PATH: `${bin}:${process.env.PATH}` });

    assert.equal(result.status, 0, result.stderr);
    const warnings = result.stdout.split('\n').filter(line => line.startsWith('WARNING: another review'));
    assert.equal(warnings.length, 1, result.stdout);
    assert.match(warnings[0], /acme\/shop#7/);
    assert.match(warnings[0], /pr_7_20260101_100000/);
  });

  test('RS-06 GitHub mode: gh that cannot read the PR stops with exit 3 and names the fallback', () => {
    const bin = writeFakeGh(root, { fail: true });

    const result = start(['https://github.com/acme/shop/pull/7'], { PATH: `${bin}:${process.env.PATH}` });

    assert.equal(result.status, 3);
    assert.match(result.stderr, /fallback/i);
    assert.ok(envOf(result), 'the env file is still printed for the fallback');
  });
});
