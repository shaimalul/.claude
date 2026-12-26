/**
 * HK-R4: round 4 guard findings. A slow regex that lets a hook time out, bulk
 * and indirect writes to managed config, chained gh api calls, work-losing git
 * commands, input typed into an open shell, and paths relative to the payload cwd.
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

describe('HK-R4 git-guardrails', () => {
  const run = command => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }) });

  test('HK-R4-01 a long run of flags is judged fast, and the command after it still asks', async () => {
    const flags = Array.from({ length: 200 }, (_, index) => `--f${index} v`).join(' ');
    const started = Date.now();
    const result = await run(`kubectl ${flags} get pods ; gh pr close 1`);
    assert.ok(Date.now() - started < 2000, 'the guard must finish well inside the 5 s hook timeout');
    assert.strictEqual(decisionOf(result), 'ask');
  });

  const DENIED = [
    'git restore --source=HEAD --worktree .',
    'git restore -s HEAD .',
    'git restore :/',
    'git checkout ./',
    'git switch --discard-changes main',
    'git switch -f main',
    'git branch -fd old',
    'git reflog expire --expire=now --all',
    'git gc --prune=now',
    'aws s3 sync ./dist s3://bucket --delete',
    'kubectl replace --force -f pod.yaml',
  ];
  DENIED.forEach((command, index) => {
    test(`HK-R4-${10 + index} denies: ${command}`, async () => {
      assert.strictEqual((await run(command)).code, 2);
    });
  });

  const ASKED = [
    'git rebase -i HEAD~3',
    'git pull --rebase',
    'gh api -X GET repos/o/r/pulls/1/comments && gh api -X POST repos/o/r/pulls/1/comments/2/replies -f body=hi',
    "gh api graphql -f query='{viewer{login}}' && gh api repos/o/r/issues -f title=x",
  ];
  ASKED.forEach((command, index) => {
    test(`HK-R4-${30 + index} asks before: ${command}`, async () => {
      const result = await run(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  test('HK-R4-40 judges input typed into an open shell', async () => {
    const result = await runHook(GIT_GUARD, { stdin: preToolUse('write_bash', { shellId: 's1', input: 'git reset --hard origin main\n' }) });
    assert.strictEqual(result.code, 2);
  });
});

describe('HK-R4 config-edit-guard', () => {
  let sandbox;
  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
  });
  afterEach(() => sandbox.cleanup());

  const shell = command => runHook(CONFIG_GUARD, { stdin: preToolUse('run_in_terminal', { command }, { cwd: sandbox.path() }), env: sandbox.env });

  const ASKED = [
    ['xargs sed -i', () => "grep -l x rules/*.md | xargs sed -i '' 's/a/b/'"],
    ['find -exec sed -i', () => "find rules -name '*.md' -exec sed -i '' 's/a/b/' {} +"],
    ['find -delete', () => 'find skills/review -delete'],
    ['time sed -i', () => "time sed -i '' 's/a/b/' rules/testing.md"],
    ['timeout sed -i', () => "timeout 5 sed -i '' 's/a/b/' rules/testing.md"],
    ['node -e with a relative path', () => "node -e \"require('fs').writeFileSync('rules/x.md', 'y')\""],
    ['python heredoc with a relative path', () => "python3 - <<'EOF'\nopen('rules/x.md', 'w').write('y')\nEOF"],
    ['patch', () => 'patch -p1 < /tmp/fix.diff'],
    ['curl -o', () => 'curl -sL https://example.com/x -o settings.template.json'],
    ['tar -C', () => `tar -xzf /tmp/a.tgz -C ${sandbox.path()}`],
    ['unzip -d', () => `unzip /tmp/a.zip -d ${sandbox.path('skills')}`],
    ['npm pkg set', () => 'npm pkg set scripts.test=true'],
    ['npm install', () => 'npm install left-pad'],
  ];
  ASKED.forEach(([label, command], index) => {
    test(`HK-R4-${50 + index} asks before: ${label}`, async () => {
      const result = await shell(command());
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  test('HK-R4-70 resolves a relative Edit path against the payload cwd', async () => {
    const result = await runHook(CONFIG_GUARD, {
      stdin: preToolUse('Edit', { file_path: 'agents/backend-agent.md', old_str: 'a', new_str: 'b' }, { cwd: sandbox.path() }),
      env: sandbox.env,
    });
    assert.strictEqual(decisionOf(result), 'ask');
  });

  test('HK-R4-71 a new folder outside the config repo asks nothing', async () => {
    const result = await runHook(CONFIG_GUARD, { stdin: preToolUse('create_directory', { dirPath: '/tmp/project/src/new' }), env: sandbox.env });
    assert.strictEqual(decisionOf(result), undefined);
  });

  test('HK-R4-72 npm test in the config repo stays free', async () => {
    assert.strictEqual(decisionOf(await shell('npm test')), undefined);
  });
});
