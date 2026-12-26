/**
 * HK-GO: git-guardrails.js still blocks a dangerous git verb when git global
 * options (`-C dir`, `-c key=value`, `--no-pager`) sit before it, or when the
 * pathspec `.` is followed by more commands. Gaps found against the upstream
 * git-guardrails skill in mattpocock/skills.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'git-guardrails.js');

const run = command => runHook(HOOK, { stdin: preToolUse('Bash', { command }) });

const BLOCKED = [
  'git -C repo reset --hard',
  'git -c core.hooksPath=/dev/null reset --hard',
  'git --no-pager reset --hard',
  'git -C repo reset --hard HEAD~1',
  'git reset -q --hard origin/main',
  'git clean -d -f',
  'git clean --force',
  'git branch --delete --force stale',
  'git checkout . && ls',
  'git checkout -- .',
  'git restore . ; echo done',
  'git restore --staged --worktree .',
];

const ALLOWED = [
  'git -C repo status',
  'git --no-pager log --oneline -5',
  'git restore --staged .',
  'git checkout ./src/file.js',
  'git clean -n',
  'git branch --delete merged-branch',
];

describe('HK-GO git-guardrails with global options and chained commands', () => {
  BLOCKED.forEach((command, index) => {
    test(`HK-GO-${String(index + 1).padStart(2, '0')} blocks: ${command}`, async () => {
      const { code } = await run(command);
      assert.strictEqual(code, 2, `expected exit 2 for: ${command}`);
    });
  });

  ALLOWED.forEach((command, index) => {
    test(`HK-GO-${String(index + 21).padStart(2, '0')} allows: ${command}`, async () => {
      const { code } = await run(command);
      assert.strictEqual(code, 0, `expected exit 0 for: ${command}`);
    });
  });
});
