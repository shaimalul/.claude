/**
 * PA: the scripts the process skills call (review, implement-phase, plan-to-docs, fix-review,
 * quality-gate). Each one does a step the skill used to describe in prose.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SKILLS = path.join(CONFIG_DIR, 'skills');
const REVIEW_SCRIPTS = path.join(SKILLS, 'review', 'scripts');
const { route } = require(path.join(REVIEW_SCRIPTS, 'route-agents'));

let root;
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), typeof text === 'string' ? text : JSON.stringify(text));
};
const readJson = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const node = (script, args, options = {}) => spawnSync('node', [script, ...args], { encoding: 'utf8', cwd: root, ...options });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'process-a-'));
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('PA route-agents.js', () => {
  test('PA-01 every change gets the three always-run agents, and each conditional agent only its files', () => {
    const routed = Object.fromEntries(route([
      'src/Cart.tsx', 'src/services/cart-service.ts', 'infra/main.tf', 'Dockerfile', 'src/ai/prompt.ts', 'src/cart.test.ts', 'README.md',
    ]).map(({ agent, files }) => [agent, files]));

    assert.deepEqual(routed, {
      'security-agent': [], 'architect-agent': [], 'bug-finder-agent': [],
      'frontend-agent': ['src/Cart.tsx'], 'ux-agent': ['src/Cart.tsx'],
      'backend-agent': ['src/services/cart-service.ts'],
      'devops-agent': ['infra/main.tf', 'Dockerfile'],
      'ai-agent': ['src/ai/prompt.ts'],
      'test-auditor': ['src/cart.test.ts'],
    });
  });
});

describe('PA collect-findings.js', () => {
  const SCRIPT = path.join(REVIEW_SCRIPTS, 'collect-findings.js');
  const inline = (prefix, code_pattern, comment) => ({ type: 'inline', prefix, file_path: 'src/a.ts', code_pattern, comment });
  const collect = () => {
    write('review.env', `MODE=github\nNAME=shop\nASSETS_DIR='${root}'\nFINDINGS_FILE='${path.join(root, 'findings.json')}'\n`);
    return node(SCRIPT, [path.join(root, 'review.env')], { env: { ...process.env, AGENT_MEMORY_ROOT: path.join(root, 'memory') } });
  };

  test('PA-02 answers merge into the findings file by prefix rank, with Memory Notes cut off and saved per repo', () => {
    write('answer-security-agent.md', `\`\`\`json\n${JSON.stringify([inline('[Question]', 'const total', 'why the copy')])}\n\`\`\`\n\n## Memory Notes\n\n- cart totals live in pricing\n`);
    write('answer-architect-agent.md', JSON.stringify([inline('[Blocker]', 'export const RATE', 'the rate is defined twice')]));
    write('agent-lint.json', []);

    const result = collect();

    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(readJson('findings.json').map(finding => [finding.prefix, finding.agents]), [['[Blocker]', ['architect-agent']], ['[Question]', ['security-agent']]]);
    assert.equal(readJson('agent-security-agent.json').length, 1);
    assert.match(fs.readFileSync(path.join(root, 'memory', 'shop', 'security-agent.md'), 'utf8'), /cart totals live in pricing/);
  });

  test('PA-03 findings on the same code from two agents become one, with the worst prefix and both agents', () => {
    write('answer-security-agent.md', JSON.stringify([inline('[Nice to have]', 'order.discount', 'no input check')]));
    write('answer-bug-finder-agent.md', JSON.stringify([inline('[Blocker]', 'order.discount ?? 0', 'undefined when no code was applied')]));

    collect();

    const [finding, ...rest] = readJson('findings.json');
    assert.deepEqual(rest, []);
    assert.equal(finding.prefix, '[Blocker]');
    assert.deepEqual(finding.agents.sort(), ['bug-finder-agent', 'security-agent']);
    assert.deepEqual(finding.also, ['no input check']);
  });

  test('PA-04 the Spec answer goes to spec-findings.json and never into the Standards findings', () => {
    write('answer-spec-agent.md', JSON.stringify([{ type: 'general', prefix: '[Blocker]', file_path: 'src/a.ts', comment: 'order history is missing' }]));

    collect();

    assert.equal(readJson('spec-findings.json').length, 1);
    assert.deepEqual(readJson('findings.json'), []);
  });

  test('PA-05 an answer that is not a JSON array of valid findings fails, names the agent, and writes no agent file', () => {
    write('answer-ux-agent.md', 'Looks good to me!');
    write('answer-frontend-agent.md', JSON.stringify([{ type: 'inline', prefix: 'Blocker', file_path: 'a.tsx', code_pattern: 'x = 1', comment: 'c' }]));

    const result = collect();

    assert.equal(result.status, 1);
    assert.match(result.stdout, /FAIL ux-agent: .*JSON array/);
    assert.match(result.stdout, /FAIL frontend-agent: prefix must be one of/);
    assert.equal(fs.existsSync(path.join(root, 'agent-ux-agent.json')), false);
  });
});

describe('PA failure-ids.js and run-checks.js', () => {
  const GATE = path.join(SKILLS, 'quality-gate', 'scripts');
  const { failureIds } = require(path.join(GATE, 'failure-ids'));
  const RUN = path.join(GATE, 'run-checks.js');
  const pkg = scripts => write('package.json', { name: 'x', scripts });
  const say = (lines, code) => `node -e "${lines.map(line => `console.log('${line}')`).join(';')};process.exit(${code})"`;

  test('PA-06 a failure ID is its test name, or its file, rule, and message, never its line', () => {
    assert.deepEqual(failureIds('test', '  ✓ keeps (2 ms)\n  ✕ adds totals (3 ms)\n ● Cart › rounds\n'), ['adds totals', 'Cart › rounds']);
    assert.deepEqual(failureIds('test', '✖ PA-01 routes (5.2ms)\nnot ok 3 - rounds down\n'), ['PA-01 routes', 'rounds down']);
    assert.deepEqual(failureIds('typecheck', "src/a.ts(3,5): error TS2322: Type 'x' is not assignable.\nsrc/b.ts:9:1 - error TS2304: Cannot find name 'y'.\n"), [
      "src/a.ts TS2322 Type 'x' is not assignable.", "src/b.ts TS2304 Cannot find name 'y'.",
    ]);
    assert.deepEqual(failureIds('lint', '/repo/src/a.ts\n  12:5  error  Unexpected any  @typescript-eslint/no-explicit-any\n'), ['/repo/src/a.ts @typescript-eslint/no-explicit-any Unexpected any']);
    assert.deepEqual(failureIds('build', 'webpack exploded\n'), []);
  });

  test('PA-07 a failure already in the baseline is pre-existing; a new ID fails the run, even in a check that was red', () => {
    pkg({ test: say(['  ✕ old failure (1 ms)'], 1), build: 'node -e "process.exit(0)"' });
    const saved = node(RUN, ['--save=base.json']);
    assert.equal(saved.status, 1);
    assert.deepEqual(readJson('base.json').checks.map(check => [check.name, check.ids]), [['test', ['old failure']], ['build', []]]);

    assert.equal(node(RUN, ['--baseline=base.json']).status, 0, 'the same failure is pre-existing');
    pkg({ test: say(['  ✕ old failure (1 ms)', '  ✕ new failure (1 ms)'], 1), build: 'node -e "process.exit(2)"' });
    const after = node(RUN, ['--baseline=base.json']);
    assert.equal(after.status, 1);
    assert.match(after.stdout, /NEW test: new failure/);
    assert.match(after.stdout, /NEW build: build failed/);
    assert.doesNotMatch(after.stdout, /NEW test: old failure/);
  });

  test('PA-08b the read-only checks run side by side, the build runs after them, and the report keeps its order', () => {
    const slow = marker => `node -e "setTimeout(() => require('fs').writeFileSync('${marker}', '1'), 2000)"`;
    pkg({ test: slow('test.done'), lint: slow('lint.done'), build: `node -e "process.exit(require('fs').existsSync('test.done') && require('fs').existsSync('lint.done') ? 0 : 3)"` });
    const begin = Date.now();
    const result = node(RUN, []);
    const seconds = (Date.now() - begin) / 1000;
    assert.equal(result.status, 0, result.stdout);
    assert.ok(seconds < 3.5, `took ${seconds}s; in sequence the two 2s checks take over 4s`);
    assert.deepEqual(result.stdout.split('\n').filter(line => /^(?:PASS|SKIP)/.test(line)).map(line => line.split(/[ :]/)[1]), ['test', 'typecheck', 'lint', 'build', 'lint-cli']);
  });

  test('PA-07b saving a baseline creates the folder it goes in', () => {
    pkg({ test: 'node -e "process.exit(0)"' });
    const result = node(RUN, ['--save=state/phase/base.json']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readJson('state/phase/base.json').checks.map(check => check.name), ['test']);
  });

  test('PA-08 a check the project has no script for is skipped, not failed', () => {
    pkg({ test: 'node -e "process.exit(0)"' });
    const result = node(RUN, []);
    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /SKIP lint/);
    assert.match(result.stdout, /SKIP typecheck/);
  });
});

describe('PA changed-files.sh', () => {
  const SCRIPT = path.join(SKILLS, 'quality-gate', 'scripts', 'changed-files.sh');
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });

  test('PA-09 the changed files are the edits and new files since the start point, minus the paths dirty at the start', () => {
    ['a.ts', 'c.ts'].forEach(file => write(file, '1\n'));
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'start');
    const start = git('rev-parse', 'HEAD').stdout.trim();
    ['a.ts', 'c.ts'].forEach(file => write(file, '2\n'));
    write('src/b.ts', 'new\n');
    write('dirty.txt', 'c.ts\n');

    const result = spawnSync('bash', [SCRIPT, start, 'dirty.txt'], { cwd: root, encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), ['a.ts', 'dirty.txt', 'src/b.ts']);
  });
});

/** A plan folder as /plan-to-docs writes it: `count` phases in a chain, each blocked by the one before */
function writePlan(count, edit = (file, text) => text) {
  const rows = [];
  for (let n = 1; n <= count; n += 1) {
    const file = `0${n}-step-${n}.md`;
    rows.push(`| ${n}   | [${file}](${file}) | ${n === 1 ? 'None' : n - 1} | step ${n} | tests pass | Pending |`);
    const text = [
      `# Phase ${n}: Step ${n}`, '', '## Goal', '', 'Do it.', '', '## Why Now', '', 'Now.', '',
      '## Dependencies', '', `- Blocked by: ${n === 1 ? 'None - can start immediately' : n - 1}`, '- Receives: x', '- Provides: y', '',
      '## Conventions', '', '- tdd: red first', '', '## Seams Under Test', '', '| Seam | New or Existing | What this phase covers at it |',
      '| ---- | --------------- | ---------------------------- |', '| CartApi | Existing | totals |', '', '## Scope', '', 'In:', '', '- x', '',
      '## Files to Add', '', '- src/a.ts - a', '', '## Files to Edit', '', '- src/b.ts - b', '', '## Implementation Steps', '', '1. Add it', '',
      '## Tests', '', '- [ ] CartApi: returns the total', '', '## Verification', '', '```bash', 'npm test',
      'node ~/.claude/scripts/lint/cli.js --changed=<start point>', '```', '', '## Done When', '', '- [ ] totals show', '',
      '## Notes for Next Phase', '', 'None.', '',
    ].join('\n');
    write(`plan/${file}`, edit(file, text));
  }
  write('src/b.ts', 'export const b = 1;\n');
  write('plan/README.md', ['# Cart', '', '## Decisions Locked', '', '| Decision | Choice |', '| --- | --- |', '| db | pg |', '',
    '## Goldfish Review', '', 'Reviewed: 2026-12-07. Findings: 2 fixed, 1 contested, 0 declined. Paraphrase confirmed: yes.', '',
    '## Phase Index', '', '| #   | File | Blocked by | Delivers | Done When | Status |', '| --- | --- | --- | --- | --- | --- |', ...rows, ''].join('\n'));
}

describe('PA check-plan.js', () => {
  const SCRIPT = path.join(SKILLS, 'plan-to-docs', 'scripts', 'check-plan.js');
  const check = () => node(SCRIPT, [path.join(root, 'plan')]);

  test('PA-10 a plan written from the templates passes', () => {
    writePlan(3);
    const result = check();
    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /Plan check: PASS/);
  });

  test('PA-11 a phase missing a template section, or a Verification without the lint CLI, fails', () => {
    writePlan(3, (file, text) => (file.startsWith('02') ? text.replace('## Why Now', '## Context').replace(/node ~.*\n/, '') : text));
    const out = check().stdout;
    assert.match(out, /FAIL 02-step-2\.md: no "## Why Now" section/);
    assert.match(out, /FAIL 02-step-2\.md: .*lint/);
  });

  test('PA-12 a blocker that is not an earlier phase, or a README row that disagrees with the phase, fails', () => {
    writePlan(3, (file, text) => (file.startsWith('03') ? text.replace('- Blocked by: 2', '- Blocked by: 1, 4') : text));
    const out = check().stdout;
    assert.match(out, /FAIL 03-step-3\.md: blocked by phase 4/);
    assert.match(out, /FAIL 03-step-3\.md: the Phase Index says blocked by 2/);
  });

  test('PA-13 a test at a seam the phase did not agree, a phase missing from the index, and more than 8 phases fail', () => {
    writePlan(9, (file, text) => text.replace('- [ ] CartApi:', '- [ ] Reducer:'));
    write('plan/README.md', fs.readFileSync(path.join(root, 'plan', 'README.md'), 'utf8').replace(/^\| 9 .*\n/m, ''));
    const out = check().stdout;
    assert.match(out, /FAIL 01-step-1\.md: the test "Reducer" is not at a seam in Seams Under Test/);
    assert.match(out, /FAIL 09-step-9\.md: not in the README Phase Index/);
    assert.match(out, /FAIL the plan has 9 phases/);
  });

  test('PA-14 a file to edit that neither exists nor comes from an earlier phase fails', () => {
    writePlan(3, (file, text) => (file.startsWith('02') ? text.replace('- src/b.ts - b', '- `src/a.ts` - a\n- src/gone.ts - c') : text));
    const out = check().stdout;
    assert.match(out, /FAIL 02-step-2\.md: Files to Edit names src\/gone\.ts/);
    assert.doesNotMatch(out, /src\/a\.ts/);
  });

  test('PA-15 a README without a dated goldfish review record fails', () => {
    writePlan(3);
    write('plan/README.md', fs.readFileSync(path.join(root, 'plan', 'README.md'), 'utf8').replace('Reviewed: 2026-12-07.', 'Reviewed: [YYYY-MM-DD].'));
    assert.match(check().stdout, /FAIL README\.md: no "Reviewed: YYYY-MM-DD\." line under "## Goldfish Review"/);
  });
});

describe('PA start-phase.js and set-phase-status.js', () => {
  const SCRIPTS = path.join(SKILLS, 'implement-phase', 'scripts');
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  const commitPlan = () => {
    writePlan(3);
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'plan');
  };
  const start = phase => node(path.join(SCRIPTS, 'start-phase.js'), [`plan/${phase}`]);
  const setStatus = (phase, ...args) => node(path.join(SCRIPTS, 'set-phase-status.js'), [`plan/${phase}`, ...args]);
  const value = (out, key) => new RegExp(`^${key}=(.*)$`, 'm').exec(out)?.[1];

  test('PA-14 a clean tree with done blockers starts: the start point is HEAD and the chat title names the plan and phase', () => {
    commitPlan();
    const result = start('01-step-1.md');
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(value(result.stdout, 'START'), git('rev-parse', 'HEAD').stdout.trim());
    assert.equal(value(result.stdout, 'CHAT_TITLE'), 'Cart - Phase 1: Step 1');
    assert.equal(value(result.stdout, 'FUTURE'), 'plan/02-step-2.md plan/03-step-3.md');
    assert.match(value(result.stdout, 'BASELINE'), /implement-phase\/plan-01\.json$/);
  });

  test('PA-15 a blocker that is not Done stops the phase, even on a dirty tree', () => {
    commitPlan();
    write('src/x.ts', 'dirty\n');
    const result = start('02-step-2.md');
    assert.equal(result.status, 1);
    assert.match(result.stdout, /STOP: phase 1 .*Pending/);
  });

  test('PA-23 a dirty tree starts from a snapshot: files and index stay, and later checks see only edits made after it', () => {
    commitPlan();
    setStatus('01-step-1.md', 'Done');
    write('src/b.ts', 'export const b = 2;\n');
    git('add', 'src/b.ts');
    write('src/old.ts', 'export const old = 1;\n');
    const before = { status: git('status', '--porcelain').stdout, staged: git('diff', '--cached').stdout };

    const result = start('02-step-2.md');

    assert.equal(result.status, 0, result.stdout + result.stderr);
    const snapshot = value(result.stdout, 'START');
    assert.notEqual(snapshot, git('rev-parse', 'HEAD').stdout.trim());
    assert.deepEqual({ status: git('status', '--porcelain').stdout, staged: git('diff', '--cached').stdout }, before);
    assert.equal(git('rev-parse', 'refs/implement-phase/plan-02').stdout.trim(), snapshot);
    assert.equal(git('show', `${snapshot}:src/old.ts`).stdout, 'export const old = 1;\n');

    write('src/b.ts', 'export const b = 3;\n');
    write('src/c.ts', 'export const c = 1;\n');
    const changed = spawnSync('bash', [path.join(SKILLS, 'quality-gate', 'scripts', 'changed-files.sh'), snapshot], { cwd: root, encoding: 'utf8' });
    assert.deepEqual(changed.stdout.trim().split('\n'), ['src/b.ts', 'src/c.ts']);
  });

  test('PA-16 Done unblocks the next phase; Partial records its start point and baseline, which a re-run reuses', () => {
    commitPlan();
    assert.equal(setStatus('01-step-1.md', 'Done').status, 0);
    assert.match(fs.readFileSync(path.join(root, 'plan', 'README.md'), 'utf8'), /^\| 1 .*\| Done \|$/m);
    assert.equal(setStatus('02-step-2.md', 'Partial', '--start=abc1234', '--baseline=/x/plan-02.json').status, 0);
    git('commit', '-qam', 'status');

    const rerun = start('02-step-2.md');
    assert.equal(value(rerun.stdout, 'START'), 'abc1234');
    assert.equal(value(rerun.stdout, 'BASELINE'), '/x/plan-02.json');
    assert.equal(value(rerun.stdout, 'RERUN'), 'yes');

    setStatus('02-step-2.md', 'Done (accepted: lint x)');
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'plan', 'README.md'), 'utf8'), /re-run/);
  });

  test('PA-17 an unknown status, or Partial without its start point, is refused', () => {
    commitPlan();
    assert.equal(setStatus('01-step-1.md', 'Finished').status, 64);
    assert.equal(setStatus('01-step-1.md', 'Partial').status, 64);
  });

  test('PA-18 the cascade lists each later phase line that names a file this phase changed', () => {
    writePlan(3, (file, text) => (file.startsWith('03') ? text.replace('- src/b.ts - b', '- src/cart.ts - reuse the total') : text));
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'plan');
    const startPoint = git('rev-parse', 'HEAD').stdout.trim();
    write('src/cart.ts', 'export const total = 1;\n');

    const result = node(path.join(SCRIPTS, 'cascade-refs.js'), ['plan/01-step-1.md', startPoint]);

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /plan\/03-step-3\.md:\d+: - src\/cart\.ts - reuse the total/);
    assert.doesNotMatch(result.stdout, /02-step-2/);
  });
});


describe('PA start-fix.js and check-progress.js', () => {
  const SCRIPTS = path.join(SKILLS, 'fix-review', 'scripts');
  const git = (...args) => spawnSync('git', args, { cwd: path.join(root, 'repo'), encoding: 'utf8' });
  const report = (repo, branch) => [
    `<header class="mast"><div class="w"><p class="mast-name">Code review</p><p class="mast-meta"><span>${repo}</span><span>${branch} to main</span><span>2026-12-04</span></p></div></header>`,
    '<section data-part="standards"><div class="w"><ol class="fl">',
    '<li class="key" data-line="42"><span class="num">1</span><div><h3>Rate twice</h3><p class="where"><a href="file:///r/src/rate.ts">src/rate.ts, line 42</a><span class="sev">Blocker</span></p></div><div class="say"><p>[Blocker] the rate is defined twice</p></div></li>',
    '<li data-line="7"><span class="num">2</span><div><h3>Name</h3><p class="where"><a href="file:///r/src/cart.ts">src/cart.ts, line 7</a><span class="sev">Suggestion</span></p></div><div class="say"><p>[Suggestion] a clearer name, maybe</p></div></li>',
    '</ol></div></section>',
    '<section class="grey" data-part="spec"><div class="w"><table class="tbl"><tbody>',
    '<tr><td>Missing or partial</td><td><code>src/orders.ts</code></td><td>no order history</td><td>Users see their orders</td></tr>',
    '<tr><td>Not asked for</td><td><code>src/export.ts</code></td><td>a CSV export</td><td></td></tr>',
    '</tbody></table></div></section>',
  ].join('\n');
  const setup = branch => {
    fs.mkdirSync(path.join(root, 'repo'));
    git('init', '-q', '-b', 'feat/cart');
    git('remote', 'add', 'origin', 'git@github.com:acme/shop.git');
    write('assets/review-report.content.html', report('acme/shop', branch));
  };
  const startFix = () => node(path.join(SCRIPTS, 'start-fix.js'), [path.join(root, 'assets', 'review-report.html')], { cwd: path.join(root, 'repo') });
  const tracker = () => path.join(root, 'assets', 'review-progress.md');

  test('PA-19 the tracker lists every Standards and Spec finding as Pending, from the fragment next to a built page', () => {
    setup('feat/cart');
    const result = startFix();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const rows = fs.readFileSync(tracker(), 'utf8').split('\n').filter(line => /^\| \d/.test(line));
    assert.deepEqual(rows.map(row => row.split('|').slice(2, 4).map(cell => cell.trim())), [
      ['[Blocker]', 'src/rate.ts:42'], ['[Suggestion]', 'src/cart.ts:7'], ['[Blocker]', 'src/orders.ts'], ['[Question]', 'src/export.ts'],
    ]);
    assert.ok(rows.every(row => row.includes('[ ] Pending')));
  });

  test('PA-20 a report for another branch stops and names the branch to check out', () => {
    setup('feat/other');
    const result = startFix();
    assert.equal(result.status, 1);
    assert.match(result.stdout, /STOP: .*feat\/other/);
  });

  test('PA-20b a repo with no hosted remote has no owner/name, so only the branch is compared', () => {
    setup('feat/cart');
    git('remote', 'set-url', 'origin', path.join(root, 'elsewhere', 'shop'));
    assert.equal(startFix().status, 0, 'a local folder as remote');
    git('remote', 'remove', 'origin');
    assert.equal(startFix().status, 0, 'no remote');
  });

  test('PA-20c a report for another hosted repo still stops', () => {
    setup('feat/cart');
    git('remote', 'set-url', 'origin', 'https://github.com/acme/other.git');
    const result = startFix();
    assert.equal(result.status, 1);
    assert.match(result.stdout, /STOP: the report is for acme\/shop/);
  });

  test('PA-21 the progress check fails a Pending row, a skip with no reason, a skipped Blocker, and a fix with no test', () => {
    setup('feat/cart');
    startFix();
    const text = fs.readFileSync(tracker(), 'utf8').split('\n').map(line => line
      .replace(/^(\| 1 .*)\[ \] Pending/, '$1[-] Skipped: not ours')
      .replace(/^(\| 2 .*)\[ \] Pending/, '$1[-] Skipped:')
      .replace(/^(\| 3 .*)\[ \] Pending/, '$1[x] Fixed')).join('\n');
    fs.writeFileSync(tracker(), text);
    const out = node(path.join(SCRIPTS, 'check-progress.js'), [tracker()]).stdout;
    assert.match(out, /FAIL row 1: a \[Blocker\] is fixed or \[!\] Blocked/);
    assert.match(out, /FAIL row 2: .*reason/);
    assert.match(out, /FAIL row 3: .*Test:/);
    assert.match(out, /FAIL row 4: still Pending/);
  });

  test('PA-22 a finished tracker passes and prints the summary table', () => {
    setup('feat/cart');
    startFix();
    const done = ['[x] Fixed - Test: src/rate.test.ts:3', '[-] Skipped: the name is the domain term', '[x] Fixed - Test: src/orders.test.ts:9', '[!] Blocked: needs a product call'];
    let n = 0;
    fs.writeFileSync(tracker(), fs.readFileSync(tracker(), 'utf8').replace(/\[ \] Pending/g, () => done[n++]));
    const result = node(path.join(SCRIPTS, 'check-progress.js'), [tracker()]);
    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /\| Blocker +\| 2 +\| 2 +\| 0 +\| 0 +\| 2 +\|/);
  });
});
