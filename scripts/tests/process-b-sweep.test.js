/**
 * PB: the scripts the process-b skills call instead of prose: domain-modeling's
 * domain-doc check, commit-all's inputs, plan check and report, create-pr's
 * readiness check, viva's scope, find-bug's leftover check, improve-claude's
 * duplication audit, and coherence's competing-library rule. Scratch folders live beside this file.
 */

const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SKILLS = path.join(CONFIG_DIR, 'skills');
const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };

let dir;
const scratch = () => fs.mkdtempSync(path.join(__dirname, '.process-b-scratch-'));
const write = (file, body) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), body);
};
const run = (cmd, args, options = {}) => spawnSync(cmd, args, { cwd: dir, env: ENV, encoding: 'utf8', ...options });
const script = (skill, name) => path.join(SKILLS, skill, 'scripts', name);
const git = (...args) => run('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args]);
const initRepo = (branch = 'feat/x') => {
  git('init', '-q', '-b', 'main');
  write('a.txt', 'a\n');
  git('add', '.');
  git('commit', '-q', '-m', 'chore: start');
  if (branch !== 'main') git('checkout', '-q', '-b', branch);
};

describe('PB domain-modeling check-domain-docs.js', () => {
  const check = (...args) => run('node', [script('domain-modeling', 'check-domain-docs.js'), ...args]);

  beforeEach(() => {
    dir = scratch();
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('PB-DM-01 a glossary and ADRs in the format pass', () => {
    write('CONTEXT.md', '# Ordering\n\nTakes orders.\n\n## Language\n\n**Order**:\nA request for goods. It ends when fulfilled.\n_Avoid_: Purchase\n');
    write('docs/adr/0001-event-sourced-orders.md', '# Event-sourced orders\n\nOrders are event-sourced because refunds need the history.\n');
    write('docs/adr/0002-postgres.md', '---\nstatus: superseded by ADR-0001\n---\n\n# Postgres for the write model\n\nWe picked Postgres.\n');
    const result = check(dir);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });

  test('PB-DM-02 an ADR with a bad name, a duplicate number, no title, or an unknown status fails', () => {
    write('docs/adr/0001-first.md', '# First\n\nDecided.\n');
    write('docs/adr/0001-second.md', '# Second\n\nDecided.\n');
    write('docs/adr/adr-3.md', '# Third\n\nDecided.\n');
    write('docs/adr/0004-fourth.md', 'Decided without a title.\n');
    write('docs/adr/0005-fifth.md', 'Status: maybe\n\n# Fifth\n\nDecided.\n');
    const { status, stdout } = check(dir);
    assert.equal(status, 1);
    assert.match(stdout, /dm\/adr-number .*0001-second\.md/);
    assert.match(stdout, /dm\/adr-name .*adr-3\.md/);
    assert.match(stdout, /dm\/adr-title .*0004-fourth\.md/);
    assert.match(stdout, /dm\/adr-status .*0005-fifth\.md/);
  });

  test('PB-DM-03 a glossary with long definitions or implementation details fails', () => {
    write('CONTEXT.md', [
      '# Billing', '', '## Language', '',
      '**Invoice**:', 'A request for payment. It is sent after delivery. It has lines. It is stored in Postgres.', '',
      '**Ledger**:', 'The record of payments, written by `src/billing/ledger.ts`.', '',
      '**Charge**:', 'One payment attempt, made through `charge()`.', '',
      '```ts', 'type Charge = {}', '```', '',
    ].join('\n'));
    const { status, stdout } = check(dir);
    assert.equal(status, 1);
    assert.match(stdout, /dm\/context-definition CONTEXT\.md:5 .*Invoice/);
    assert.match(stdout, /dm\/context-implementation CONTEXT\.md:9 /);
    assert.match(stdout, /dm\/context-implementation CONTEXT\.md:12 /);
    assert.match(stdout, /dm\/context-implementation CONTEXT\.md:14 /);
  });

  test('PB-DM-04 heading-style terms are read as terms too', () => {
    write('CONTEXT.md', '# Workers\n\n## Language\n\n### Worker\n\nA one-shot job.\n\nIt runs once. It reports. It exits. It logs.\n');
    assert.match(check(dir).stdout, /dm\/context-definition CONTEXT\.md:5 .*Worker/);
  });

  test('PB-DM-05 --next-adr prints the next free number, and 0001 for a new folder', () => {
    write('docs/adr/0001-a.md', '# A\n\nx\n');
    write('docs/adr/0007-b.md', '# B\n\nx\n');
    assert.equal(check('--next-adr', path.join(dir, 'docs/adr')).stdout.trim(), path.join(dir, 'docs/adr/0008-'));
    assert.equal(check('--next-adr', path.join(dir, 'missing/adr')).stdout.trim(), path.join(dir, 'missing/adr/0001-'));
  });
});

describe('PB commit-all scripts', () => {
  const collect = () => run('bash', [script('commit-all', 'collect.sh')]);
  const checkPlan = plan => run('node', [script('commit-all', 'check-plan.js'), '-'], { input: JSON.stringify(plan) });
  const report = (...args) => run('bash', [script('commit-all', 'report.sh'), ...args]);
  const docInputs = (...files) => run('node', [script('commit-all', 'doc-inputs.js'), ...files]);

  beforeEach(() => {
    dir = scratch();
    initRepo();
    write('src/b.ts', 'export const b = 1;\n');
    write('a.txt', 'changed\n');
    git('add', 'a.txt');
    write('docs/new file.md', '# New\n');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('PB-CA-01 collect.sh names the branch, whether it is protected, the staged files, and every untracked file with its content', () => {
    const { status, stdout } = collect();
    assert.equal(status, 0);
    assert.match(stdout, /^branch=feat\/x$/m);
    assert.match(stdout, /^protected=no$/m);
    assert.match(stdout, /## staged\nM\ta\.txt/);
    assert.match(stdout, /## untracked\ndocs\/new file\.md\nsrc\/b\.ts/);
    assert.match(stdout, /\+export const b = 1;/);
    git('checkout', '-q', '-b', 'release/1.2');
    assert.match(collect().stdout, /^protected=yes$/m);
  });

  test('PB-CA-01b collect.sh works in a new repo with no commit yet, where a staged file still shows its content', () => {
    fs.rmSync(path.join(dir, '.git'), { recursive: true });
    git('init', '-q', '-b', 'feat/x');
    git('add', 'a.txt');
    const { status, stdout, stderr } = collect();
    assert.equal(status, 0, stderr);
    assert.match(stdout, /^\+changed$/m);
    assert.match(stdout, /\+export const b = 1;/);
  });

  test('PB-CA-02 check-plan.js fails a plan that drops, repeats, or invents a file, or breaks the message format', () => {
    const { status, stdout } = checkPlan([
      { message: 'feat: add b', files: ['src/b.ts', 'ghost.ts'] },
      { message: 'docs: added notes', files: ['src/b.ts'] },
    ]);
    assert.equal(status, 1);
    assert.match(stdout, /plan\/missing a\.txt/);
    assert.match(stdout, /plan\/missing docs\/new file\.md/);
    assert.match(stdout, /plan\/duplicate src\/b\.ts/);
    assert.match(stdout, /plan\/unknown ghost\.ts/);
    assert.match(stdout, /plan\/message "docs: added notes" .*imperative/);
  });

  test('PB-CA-02b check-plan.js fails a group that mixes a test with the code it covers', () => {
    write('src/b.test.ts', "it('is 1', () => {});\n");
    const docs = { message: 'docs: add notes', files: ['docs/new file.md'] };
    const mixed = checkPlan([{ message: 'feat: add b', files: ['src/b.ts', 'src/b.test.ts', 'a.txt'] }, docs]);
    assert.equal(mixed.status, 1);
    assert.match(mixed.stdout, /plan\/mixed-tests "feat: add b" .*src\/b\.test\.ts/);
    const split = checkPlan([{ message: 'feat: add b', files: ['src/b.ts', 'a.txt'] }, { message: 'test: cover b', files: ['src/b.test.ts'] }, docs]);
    assert.equal(split.status, 0, split.stdout);
  });

  test('PB-CA-03 a complete plan prints one chain that resets, then adds and commits each group', () => {
    const { status, stdout } = checkPlan([
      { message: 'feat: add b and change a', files: ['src/b.ts', 'a.txt'] },
      { message: 'docs: add "new" notes', files: ['docs/new file.md'] },
    ]);
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^git reset -q && \\$/m);
    const chain = run('bash', ['-c', stdout.replace(/git commit/g, 'git -c core.hooksPath=/dev/null -c commit.gpgsign=false commit')]);
    assert.equal(chain.status, 0, chain.stderr);
    assert.equal(git('log', '--format=%s', '-2').stdout, 'docs: add "new" notes\nfeat: add b and change a\n');
    assert.equal(git('status', '--porcelain').stdout, '');
  });

  test('PB-CA-06 a file on the skip list is left out of the chain', () => {
    const { status, stdout } = checkPlan([{ message: 'feat: add b', files: ['src/b.ts', 'a.txt'] }, { skip: ['docs/new file.md'] }]);
    assert.equal(status, 0, stdout);
    assert.doesNotMatch(stdout, /new file/);
  });

  test('PB-CA-04 report.sh prints the commits since the start and exactly one closing line', () => {
    const start = git('rev-parse', 'HEAD').stdout.trim();
    assert.match(report(start, '2').stdout, /No commits created/);
    git('commit', '-q', '-m', 'fix: change a');
    const partial = report(start, '2').stdout;
    assert.match(partial, /\| 1 \| [0-9a-f]{7,} \| fix: change a \|/);
    assert.match(partial, /Landed 1 of 2 commits/);
    git('add', '.');
    git('commit', '-q', '-m', 'feat: add the rest');
    assert.match(report(start, '2').stdout, /All changes committed successfully\./);
  });

  test('PB-CA-05 doc-inputs.js lists the AGENTS.md chain of each file, the glossary, and the next ADR', () => {
    write('AGENTS.md', '# Root\n');
    write('src/AGENTS.md', '# Src\n');
    write('src/CLAUDE.md', '# Src\n');
    write('CONTEXT.md', '# Ctx\n');
    write('docs/adr/0003-x.md', '# X\n\ny\n');
    write('docs/TESTING.md', '# Testing\n');
    const { status, stdout } = docInputs('src/b.ts', 'src/b.test.ts');
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^src\/b\.ts: AGENTS\.md src\/AGENTS\.md src\/CLAUDE\.md$/m);
    assert.match(stdout, /^docs: docs\/TESTING\.md$/m);
    assert.match(stdout, /^glossary: CONTEXT\.md$/m);
    assert.match(stdout, /^next-adr: docs\/adr\/0004-$/m);
  });
});

describe('PB create-pr pr-ready.js', () => {
  const ready = title => run('node', [script('create-pr', 'pr-ready.js'), title]);

  beforeEach(() => {
    dir = scratch();
    initRepo('feat/add-error-boundary');
    run('git', ['init', '-q', '--bare', 'origin.git']);
    git('remote', 'add', 'origin', 'https://github.com/acme/shop.git');
    git('config', `url.${path.join(dir, 'origin.git')}.insteadOf`, 'https://github.com/acme/shop.git');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('PB-PR-01 a pushed branch and a Conventional title print the create call values', () => {
    git('push', '-q', 'origin', 'feat/add-error-boundary');
    const { status, stdout } = ready('feat: add shared error boundary');
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^owner=acme\nrepo=shop\nhead=feat\/add-error-boundary$/m);
  });

  test('PB-PR-02 a branch missing from the remote, or behind it, stops with the push the user runs', () => {
    assert.match(ready('feat: add x').stdout, /pr\/not-pushed .*git push --set-upstream origin feat\/add-error-boundary/);
    git('push', '-q', 'origin', 'feat/add-error-boundary');
    write('b.txt', 'b\n');
    git('add', 'b.txt');
    git('commit', '-q', '-m', 'feat: more');
    const { status, stdout } = ready('feat: add x');
    assert.equal(status, 1);
    assert.match(stdout, /pr\/stale-remote/);
  });

  test('PB-PR-03 a title outside the format or over 72 characters fails', () => {
    git('push', '-q', 'origin', 'feat/add-error-boundary');
    assert.match(ready('Add error boundary').stdout, /pr\/title /);
    assert.match(ready('feat: added error boundary').stdout, /pr\/title .*imperative/);
    assert.match(ready(`feat: ${'x'.repeat(70)}`).stdout, /pr\/title-length/);
    assert.equal(ready(`feat: ${'x'.repeat(62)}`).status, 0);
  });
});

describe('PB viva scope.sh', () => {
  const scope = (...args) => run('bash', [script('viva', 'scope.sh'), ...args]);

  beforeEach(() => {
    dir = scratch();
    initRepo('feat/parent');
    write('p.txt', 'parent\n');
    git('add', 'p.txt');
    git('commit', '-q', '-m', 'feat: parent');
    git('checkout', '-q', '-b', 'feat/child');
    write('c.txt', 'child\n');
    git('add', 'c.txt');
    git('commit', '-q', '-m', 'feat: child');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('PB-VI-01 with no range, the scope is the branch since its parent plus uncommitted and untracked work', () => {
    write('a.txt', 'edited\n');
    write('new.txt', 'untracked\n');
    const { status, stdout } = scope();
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^scope: git diff [0-9a-f]{40} \(base feat\/parent\) plus untracked files$/m);
    assert.match(stdout, /\+child/);
    assert.match(stdout, /\+edited/);
    assert.match(stdout, /\+untracked/);
    assert.doesNotMatch(stdout, /\+parent/);
  });

  test('PB-VI-02 a range is diffed as given, and an empty scope fails', () => {
    const ranged = scope('HEAD~1..HEAD');
    assert.match(ranged.stdout, /^scope: git diff HEAD~1\.\.HEAD$/m);
    assert.match(ranged.stdout, /\+child/);
    const empty = scope('HEAD..HEAD');
    assert.equal(empty.status, 1);
    assert.match(empty.stderr, /empty/);
  });
});

describe('PB find-bug debug-leftovers.sh', () => {
  const leftovers = (...args) => run('bash', [script('find-bug', 'debug-leftovers.sh'), ...args]);

  beforeEach(() => {
    dir = scratch();
    initRepo();
    write('old.ts', "console.log('[DEBUG-old] committed long ago');\n");
    git('add', 'old.ts');
    git('commit', '-q', '-m', 'chore: old');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('PB-FB-01 a tagged log left in a changed or untracked file fails with its place', () => {
    write('a.txt', "a\nconsole.log('[DEBUG-a4f2] total', total);\n");
    write('src/probe.ts', "logger.debug('[DEBUG-a4f2] here');\n");
    const { status, stdout } = leftovers();
    assert.equal(status, 1);
    assert.match(stdout, /^a\.txt:2:/m);
    assert.match(stdout, /^src\/probe\.ts:1:/m);
    assert.doesNotMatch(stdout, /old\.ts/);
  });

  test('PB-FB-02 a clean tree passes, and a named prefix narrows the search', () => {
    write('a.txt', "console.log('[DEBUG-a4f2] x');\n");
    assert.equal(leftovers('[DEBUG-zz99]').status, 0);
    write('a.txt', 'a\n');
    assert.equal(leftovers().status, 0);
  });
});

describe('PB improve-claude duplication-audit.js', () => {
  const audit = root => run('node', [script('improve-claude', 'duplication-audit.js'), root]);
  const shared = Array.from({ length: 12 }, (_, i) => `- Shared rule number ${i} that is long enough to count as substantive`);
  const skill = (name, lines) => write(`skills/${name}/SKILL.md`, ['---', `name: ${name}`, '---', '', `# ${name}`, '', ...lines, ''].join('\n'));

  beforeEach(() => {
    dir = scratch();
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('PB-IC-01 two skills sharing 12 substantive lines fail, naming the pair', () => {
    skill('alpha', shared);
    skill('beta', shared);
    skill('gamma', shared.slice(0, 5));
    const { status, stdout } = audit(dir);
    assert.equal(status, 1);
    assert.match(stdout, /12 shared lines: alpha <-> beta/);
    assert.doesNotMatch(stdout, /gamma/);
  });

  test('PB-IC-02 the live config has no pair over the threshold', () => {
    const { status, stdout } = audit(CONFIG_DIR);
    assert.equal(status, 0, stdout);
  });
});

describe('PB coherence package-json/competing-libs', () => {
  const { lintCompetingLibs } = require('../lint/file-rules/package-coherence');
  const manifest = (dependencies, devDependencies = {}) => JSON.stringify({ name: 'app', dependencies, devDependencies }, null, 2);

  test('PB-CO-01 two libraries for one job fail once per job, on the second one, naming both', () => {
    const problems = lintCompetingLibs(manifest({ moment: '2', 'date-fns': '3', axios: '1', 'react-hook-form': '7' }, { jest: '29', vitest: '2', formik: '2' }));
    assert.deepEqual(problems.map(p => p.ruleId), ['package-json/competing-libs', 'package-json/competing-libs', 'package-json/competing-libs']);
    assert.match(problems[0].message, /dates: moment, date-fns/);
    assert.equal(problems[0].line, 5);
    assert.match(problems.map(p => p.message).join('\n'), /test runner: jest, vitest/);
    assert.match(problems.map(p => p.message).join('\n'), /forms: react-hook-form, formik/);
  });

  test('PB-CO-02 packages of one family, a library another one requires (emotion under MUI), and one library per job pass', () => {
    assert.deepEqual(lintCompetingLibs(manifest({ redux: '5', '@reduxjs/toolkit': '2', 'react-redux': '9', lodash: '4', 'lodash-es': '4', 'lodash.get': '4' })), []);
    assert.deepEqual(lintCompetingLibs(manifest({ '@mui/material': '6', '@emotion/react': '11', '@emotion/styled': '11', 'styled-components': '6' })), []);
    assert.deepEqual(lintCompetingLibs('not json'), []);
  });
});

