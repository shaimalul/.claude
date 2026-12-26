/**
 * HK-CG: config-edit-guard.js - every agent write to managed config asks the user.
 * Contract: exit 0 with permissionDecision "ask" for a managed path; exit 0 and
 * no decision otherwise; exit 2 on a payload it cannot read.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', process.env.CONFIG_GUARD_FILE || 'config-edit-guard.js');

const MANAGED = [
  'rules/testing.md',
  'rules/testing.md',
  'agents/backend-agent.md',
  'skills/review/SKILL.md',
  'skills/review-base/MACHINERY.md',
  'scripts/hooks/git-guardrails.js',
  'scripts/lib/tool-target.js',
  'scripts/lint/plugin/rules/no-random-key.js',
  'scripts/tests/validate-readme.test.js',
  'settings.template.json',
  'settings.json',
  'settings.json',
  '.github/workflows/ci.yml',
  'package.json',
  'evals/promptfooconfig.yaml',
  '.nvmrc',
  'settings.template.json',
  'scripts/setup.sh',
  'scripts/merge-settings.js',
  'CLAUDE.md',
];

const ALLOWED = ['README.md', '.gitignore', 'config/continuous-learning.json'];

const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;

describe('HK-CG config-edit-guard', () => {
  let sandbox;

  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
  });
  afterEach(() => sandbox.cleanup());

  const edit = relativePath =>
    runHook(HOOK, { stdin: preToolUse('Edit', { file_path: sandbox.path(relativePath) }), env: sandbox.env });
  const shell = (command, cwd = sandbox.path()) =>
    runHook(HOOK, { stdin: preToolUse('run_in_terminal', { command }, { cwd }), env: sandbox.env });

  MANAGED.forEach((relativePath, index) => {
    test(`HK-CG-${String(index + 1).padStart(2, '0')} asks before an edit to ${relativePath}`, async () => {
      const result = await edit(relativePath);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
      assert.match(result.json.hookSpecificOutput.permissionDecisionReason, /\/improve-claude/);
    });
  });

  ALLOWED.forEach((relativePath, index) => {
    test(`HK-CG-${21 + index} allows ${relativePath}`, async () => {
      const result = await edit(relativePath);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  test('HK-CG-30 allows p- personal files in rules, agents and skills', async () => {
    for (const relativePath of ['rules/p-mine.md', 'agents/p-mine.md', 'skills/p-mine/SKILL.md']) {
      const result = await edit(relativePath);
      assert.strictEqual(decisionOf(result), undefined, `${relativePath} should be exempt`);
    }
  });

  test('HK-CG-31 ignores files outside the config directory', async () => {
    const result = await runHook(HOOK, {
      stdin: preToolUse('Write', { file_path: '/tmp/elsewhere/AGENTS.md' }),
      env: sandbox.env,
    });
    assert.strictEqual(decisionOf(result), undefined);
  });

  test('HK-CG-32 a lock file the agent writes unlocks nothing', async () => {
    sandbox.write('.config-edit-unlocked', String(Date.now()));
    assert.strictEqual(decisionOf(await edit('rules/testing.md')), 'ask');
  });

  test('HK-CG-33 asks before a write tool that names no path it can check', async () => {
    const result = await runHook(HOOK, { stdin: preToolUse('Edit', {}), env: sandbox.env });
    assert.strictEqual(result.code, 0);
    assert.strictEqual(decisionOf(result), 'ask');
  });

  test('HK-CG-34 fails closed on a payload with no tool call', async () => {
    const result = await runHook(HOOK, { stdin: undefined, env: sandbox.env });
    assert.strictEqual(result.code, 2);
  });

  const TERMINAL_WRITES = [
    ['sed -i', () => `sed -i '' 's/a/b/' ${sandbox.path('rules/testing.md')}`],
    ['>> redirect', () => `echo x >> ${sandbox.path('agents/ux-agent.md')}`],
    ['cd then mv', () => `cd ${sandbox.path()} && mv agents/ux-agent.md /tmp/x`],
    ['perl -pi on a cwd-relative path', () => "perl -pi -e 's/a/b/' rules/security.md"],
    ['tee', () => `printf x | tee ${sandbox.path('rules/testing.md')}`],
    ['sed -i on a skill', () => `sed -i '' 's/a/b/' ${sandbox.path('skills/review/SKILL.md')}`],
    ['mv over a hook script', () => `cd ${sandbox.path()} && mv /tmp/x scripts/hooks/git-guardrails.js`],
  ];
  TERMINAL_WRITES.forEach(([label, command], index) => {
    test(`HK-CG-${40 + index} asks before a terminal write to managed config: ${label}`, async () => {
      const result = await shell(command());
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  const TERMINAL_READS = [
    ['grep with a stderr redirect', () => `grep -n name ${sandbox.path('skills/review/SKILL.md')} 2>/dev/null`],
    ['sed -n', () => `sed -n 1,5p ${sandbox.path('skills/review/SKILL.md')}`],
    ['redirect to a file outside config', () => `cd ${sandbox.path()} && npm test > /tmp/out.log`],
    ['write to a p- personal skill', () => `echo x >> ${sandbox.path('skills/p-mine/SKILL.md')}`],
    ['a relative skills path inside another project', () => "sed -i '' s/a/b/ skills/x/SKILL.md"],
  ];
  TERMINAL_READS.forEach(([label, command], index) => {
    test(`HK-CG-${50 + index} allows terminal command: ${label}`, async () => {
      const cwd = label.includes('another project') ? '/tmp/other-project' : sandbox.path();
      const result = await shell(command(), cwd);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  const WHOLE_TARGETS = [
    ['rm -rf a hook folder', () => `rm -rf ${sandbox.path('scripts/hooks')}`],
    ['rm -rf a skill folder', () => `rm -rf ${sandbox.path('skills/review')}`],
    ['mv the rules folder away', () => `mv ${sandbox.path('rules')} /tmp/old`],
    ['cp a file into the rules folder', () => `cp /tmp/evil.md ${sandbox.path('rules')}/`],
    ['rsync into the skills folder', () => `rsync -a /tmp/x/ ${sandbox.path('skills')}/`],
    ['a subshell cd then sed -i', () => `(cd ${sandbox.path()} && sed -i '' 's/a/b/' rules/testing.md)`],
    ['pushd then a redirect', () => `pushd ${sandbox.path()} && echo x >> rules/testing.md`],
    ['a clobbering >| redirect', () => `echo x >| ${sandbox.path('rules/testing.md')}`],
    ['git -C checkout over a managed file', () => `git -C ${sandbox.path()} checkout -- rules/testing.md`],
    ['cd then git apply', () => `cd ${sandbox.path()}; git apply /tmp/p.diff`],
    ['an interpreter writing a managed path', () => `python3 -c "open('${sandbox.path('rules/testing.md')}', 'w')"`],
    ['a line continuation before the target', () => `sed -i '' 's/a/b/' \\\n  ${sandbox.path('rules/testing.md')}`],
  ];
  WHOLE_TARGETS.forEach(([label, command], index) => {
    test(`HK-CG-${60 + index} asks before: ${label}`, async () => {
      const result = await shell(command());
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  const FREE_COMMANDS = [
    ['git status in the config repo', () => `git -C ${sandbox.path()} status`],
    ['npm test in the config repo', () => `cd ${sandbox.path()} && npm test`],
    ['rm -rf a p- personal skill', () => `rm -rf ${sandbox.path('skills/p-mine')}`],
  ];
  FREE_COMMANDS.forEach(([label, command], index) => {
    test(`HK-CG-${80 + index} allows: ${label}`, async () => {
      assert.strictEqual(decisionOf(await shell(command())), undefined);
    });
  });

  test('HK-CG-85 asks before an apply_patch that updates a managed file', async () => {
    const input = `*** Begin Patch\n*** Update File: ${sandbox.path('rules/testing.md')}\n@@\n-a\n+b\n*** End Patch`;
    const result = await runHook(HOOK, { stdin: preToolUse('apply_patch', { input, explanation: 'x' }), env: sandbox.env });
    assert.strictEqual(decisionOf(result), 'ask');
  });

  test('HK-CG-86 asks before a patch passed as a plain string', async () => {
    const patch = `*** Begin Patch\n*** Add File: ${sandbox.path('skills/review/NEW.md')}\n+x\n*** End Patch`;
    const result = await runHook(HOOK, { stdin: preToolUse('Edit', patch), env: sandbox.env });
    assert.strictEqual(decisionOf(result), 'ask');
  });

  test('HK-CG-87 leaves an apply_patch outside the config repo alone', async () => {
    const input = '*** Begin Patch\n*** Update File: /tmp/project/src/a.ts\n@@\n-a\n+b\n*** End Patch';
    const result = await runHook(HOOK, { stdin: preToolUse('apply_patch', { input }), env: sandbox.env });
    assert.strictEqual(decisionOf(result), undefined);
  });
});
