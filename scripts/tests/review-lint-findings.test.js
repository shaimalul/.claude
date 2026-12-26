/**
 * LF: review's lint-findings.js is the deterministic reviewer. It runs the
 * lint layer on the review's changes and writes the problems the change added
 * as findings in the review-base output format, to agent-lint.json.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'review', 'scripts', 'lint-findings.js');
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });

let root;
let assets;
const write = (base, file, text) => {
  fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true });
  fs.writeFileSync(path.join(base, file), text);
};
const findings = () => JSON.parse(fs.readFileSync(path.join(assets, 'agent-lint.json'), 'utf8'));
const run = (envLines, cwd) => {
  const env = path.join(assets, 'review.env');
  fs.writeFileSync(env, `${[`ASSETS_DIR='${assets}'`, `CHANGED_FILES_FILE='${path.join(assets, 'changed.txt')}'`, ...envLines].join('\n')}\n`);
  return spawnSync('node', [SCRIPT, env], { cwd, encoding: 'utf8', timeout: 60000 });
};

describe('LF lint-findings.js', () => {
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-review-'));
    assets = path.join(root, 'assets');
    fs.mkdirSync(assets);
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  test('LF-01 local mode reports what the change added since the fixed point, and nothing older', () => {
    const repo = path.join(root, 'repo');
    write(repo, 'package.json', '{}');
    write(repo, 'src/a.ts', 'console.log(1);\n');
    git(repo, 'init', '-q');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-qm', 'init');
    write(repo, 'src/a.ts', 'console.log(1);\nexport default function load() { return 1; }\n');
    write(assets, 'changed.txt', 'src/a.ts\n');
    const result = run(['MODE=local', 'FIXED_POINT=HEAD'], repo);
    assert.equal(result.status, 0, result.stderr);
    const [finding, ...rest] = findings();
    assert.deepEqual(rest, []);
    assert.equal(finding.type, 'inline');
    assert.equal(finding.file_path, 'src/a.ts');
    assert.match(finding.comment, /named export/);
    assert.ok('export default function load() { return 1; }'.includes(finding.code_pattern));
  });

  test('LF-02 GitHub mode lints the files at the PR head and keeps the lines the PR added', () => {
    const files = path.join(assets, 'files');
    const diffs = path.join(assets, 'diffs');
    write(files, 'src_a.test.ts.content', "import { run } from './a';\nvi.mock('axios');\nit('runs', () => { expect(run()).toBe(1); });\n");
    write(diffs, 'src_a.test.ts.diff', "@@ -1,2 +1,3 @@\n import { run } from './a';\n+vi.mock('axios');\n it('runs', () => { expect(run()).toBe(1); });\n");
    write(assets, 'changed.txt', 'src/a.test.ts\n');
    const result = run(['MODE=github', `FILES_DIR='${files}'`, `DIFFS_DIR='${diffs}'`], root);
    assert.equal(result.status, 0, result.stderr);
    const [finding] = findings();
    assert.equal(finding.prefix, '[Blocker]');
    assert.equal(finding.code_pattern, "vi.mock('axios');");
    assert.match(finding.comment, /Library Swap Test/);
  });

  test('LF-04 a test that cannot fail for the right reason blocks the merge', () => {
    const files = path.join(assets, 'files');
    const diffs = path.join(assets, 'diffs');
    const lines = [
      "import { load } from './api';",
      'let calls = 0;',
      "it('counts', () => { calls = 1; });",
      "it('loads', async () => {",
      '  global.fetch = vi.fn(() => calls);',
      '  const rows = await load();',
      "  screen.findByText('saved');",
      '  if (rows.length) expect(rows[0]).toBe(1);',
      '});',
    ];
    write(files, 'src_api.test.ts.content', `${lines.join('\n')}\n`);
    write(diffs, 'src_api.test.ts.diff', `@@ -0,0 +1,9 @@\n${lines.map(line => `+${line}`).join('\n')}\n`);
    write(assets, 'changed.txt', 'src/api.test.ts\n');
    const result = run(['MODE=github', `FILES_DIR='${files}'`, `DIFFS_DIR='${diffs}'`], root);
    assert.equal(result.status, 0, result.stderr);
    const blockers = findings().filter(finding => finding.prefix === '[Blocker]').map(finding => /\(([^()]+)\)$/.exec(finding.comment)[1]);
    ['no-fetch-mock', 'no-conditional-expect', 'no-shared-test-state', 'await-async-test-calls'].forEach(rule => assert.ok(blockers.includes(`claude-rules/${rule}`), `${rule} in ${blockers}`));
  });

  test('LF-03 a change with nothing to lint writes an empty list', () => {
    write(assets, 'changed.txt', 'docs/notes.txt\n');
    const result = run(['MODE=github', `FILES_DIR='${path.join(assets, 'files')}'`, `DIFFS_DIR='${path.join(assets, 'diffs')}'`], root);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(findings(), []);
  });
});
