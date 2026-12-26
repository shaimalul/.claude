/**
 * HK-R5: round 5 guard findings. Quoted command words, graphql bodies the
 * guard cannot read, aws s3 behind global flags, interpreter code that builds
 * config paths, chmod on the hook machinery, everyday commands that must stay
 * free, and very long commands that must never time a guard out.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;
const run = command => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }) });

describe('HK-R5 git-guardrails', () => {
  const DENIED = [
    'git "reset" --hard',
    "git 'reset' --hard",
    'g"it" reset --hard',
    'git r"eset" --hard',
    "python3 -c \"import subprocess; subprocess.run(['git', 'reset', '--hard'])\"",
    "node -e \"require('child_process').execFileSync('git', ['reset', '--hard'])\"",
    'aws --profile prod s3 rm s3://bucket/key',
    'aws --region eu-west-1 s3 rb s3://bucket --force',
    'aws --profile prod s3 sync ./dist s3://bucket --delete',
    'aws s3 mv s3://a/k s3://b/k',
  ];
  DENIED.forEach((command, index) => {
    test(`HK-R5-${String(index + 1).padStart(2, '0')} denies: ${command}`, async () => {
      assert.strictEqual((await run(command)).code, 2);
    });
  });

  const ASKED = [
    'gh api graphql -f query="$MUTATION"',
    'gh api graphql -F query=@reply.graphql',
    'gh api graphql --input body.json',
    "gh api graphql -f query='Mutation { x }'",
  ];
  ASKED.forEach((command, index) => {
    test(`HK-R5-${20 + index} asks before: ${command}`, async () => {
      const result = await run(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  const FREE = [
    "gh api graphql -f query='query { viewer { login } }'",
    'gh pr checkout 12',
    'gh variable get NAME',
    'gh repo set-default o/r',
    'git merge --abort',
    'git rebase --continue',
    'git restore --staged -- .',
    'git log --grep="push" --oneline',
    'grep -rn "git reset --hard" docs/',
  ];
  FREE.forEach((command, index) => {
    test(`HK-R5-${30 + index} lets everyday work run: ${command}`, async () => {
      const result = await run(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  test('HK-R5-50 a very long command is judged fast and asks rather than timing out', async () => {
    const command = `git branch -d ${'x '.repeat(150000)}`;
    const started = Date.now();
    const result = await run(command);
    assert.ok(Date.now() - started < 2000, 'the guard must finish well inside its 5 s timeout');
    assert.strictEqual(decisionOf(result), 'ask');
  });
});

describe('HK-R5 config-edit-guard', () => {
  let sandbox;
  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
  });
  afterEach(() => sandbox.cleanup());

  const shell = (command, cwd = sandbox.path()) =>
    runHook(CONFIG_GUARD, { stdin: preToolUse('run_in_terminal', { command }, { cwd }), env: sandbox.env });

  const ASKED = [
    ['interpreter code that builds a config path', () => "python3 - <<'EOF'\nfrom pathlib import Path\nfor p in Path('skills').glob('*/SKILL.md'):\n    p.write_text('x')\nEOF"],
    ['chmod on the hook wrapper', () => `chmod -x ${sandbox.path('scripts/hooks/run-node.sh')}`],
    ['dd of= a managed file', () => `dd if=/tmp/x of=${sandbox.path('settings.template.json')}`],
    ['curl with bundled -sSo', () => `curl -sSo ${sandbox.path('settings.template.json')} https://example.com/x`],
  ];
  ASKED.forEach(([label, command], index) => {
    test(`HK-R5-${60 + index} asks before: ${label}`, async () => {
      const result = await shell(command());
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  test('HK-R5-70 interpreter code in another project asks nothing', async () => {
    const result = await shell("python3 - <<'EOF'\nprint('hi')\nEOF", '/tmp/other-project');
    assert.strictEqual(decisionOf(result), undefined);
  });

  test('HK-R5-71 a very long command is judged fast and asks rather than timing out', async () => {
    const started = Date.now();
    const result = await shell(`${'cd a && '.repeat(40000)}ls`);
    assert.ok(Date.now() - started < 2000);
    assert.strictEqual(decisionOf(result), 'ask');
  });
});
