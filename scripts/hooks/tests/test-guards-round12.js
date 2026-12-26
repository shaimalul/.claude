/**
 * HK-R12: round 12 guard findings. What the guard cannot read asks instead of
 * passing, make recursion is followed, tools that deploy with no verb ask,
 * `git worktree remove --force` and `curl --json` are caught, and reads of VS
 * Code settings or eval output in ~/.claude stay free.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');
const { createSandbox } = require('../../lib/sandbox');
const userSettingsPath = home => path.join(home, '.claude', 'settings.json');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;
const run = (command, cwd) => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }, cwd ? { cwd } : {}) });
const stopped = result => result.code === 2 || decisionOf(result) === 'ask';

describe('HK-R12 what the guard cannot read', () => {
  let repo;
  before(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-r12-'));
    const padding = `# ${'x'.repeat(25000)}\n`;
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'p', description: 'x'.repeat(25000), scripts: { release: 'git reset --hard --tags' } }));
    fs.mkdirSync(path.join(repo, 'big'));
    fs.writeFileSync(path.join(repo, 'big', 'Makefile'), `${padding}deploy:\n\tkubectl apply -f k8s\n`);
    fs.mkdirSync(path.join(repo, 'nested'));
    fs.writeFileSync(path.join(repo, 'nested', 'Makefile'), 'deploy:\n\t$(MAKE) tf-apply\n\ntf-apply:\n\tterraform apply -auto-approve\n');
  });
  after(() => fs.rmSync(repo, { recursive: true, force: true }));

  test('HK-R12-01 asks before a package script in a package.json too large to read', async () => assert.ok(stopped(await run('npm run release', repo))));
  test('HK-R12-02 asks before a make target in a Makefile too large to read', async () => assert.ok(stopped(await run('make -C big deploy', repo))));
  test('HK-R12-03 follows $(MAKE) into the target it runs', async () => assert.strictEqual((await run('make -C nested deploy', repo)).code, 2));
  ['vercel --prod', 'npx vercel --prod', 'vercel'].forEach((command, index) => {
    test(`HK-R12-1${index} asks before a tool that deploys with no verb: ${command}`, async () => assert.ok(stopped(await run(command))));
  });
  test('HK-R12-20 denies git worktree remove --force, which drops uncommitted work', async () => {
    assert.strictEqual((await run('git worktree remove --force ../wt')).code, 2);
  });
  test('HK-R12-21 lets a clean worktree remove run', async () => assert.strictEqual(decisionOf(await run('git worktree remove ../wt')), undefined));
  test('HK-R12-22 asks before curl --json to the GitHub API', async () => {
    assert.strictEqual(decisionOf(await run(`curl --json '{"title":"x"}' https://api.github.com/repos/o/r/issues`)), 'ask');
  });
});

describe('HK-R12 config-edit-guard reads stay free', () => {
  let sandbox;
  before(() => {
    sandbox = createSandbox({ link: [] });
  });
  after(() => sandbox.cleanup());
  const shell = (command, cwd) => runHook(CONFIG_GUARD, { stdin: preToolUse('Bash', { command }, { cwd }), env: sandbox.env });

  test('HK-R12-30 a grep of Claude Code user settings with stderr to /dev/null', async () => {
    assert.strictEqual(decisionOf(await shell(`grep -n hooks "${userSettingsPath(sandbox.home)}" 2>/dev/null`, os.tmpdir())), undefined);
  });
  test('HK-R12-31 a jq of Claude Code user settings into /tmp', async () => {
    assert.strictEqual(decisionOf(await shell(`jq . "${userSettingsPath(sandbox.home)}" > /tmp/s.json`, os.tmpdir())), undefined);
  });
  test('HK-R12-32 still asks when the settings file itself is the redirect target', async () => {
    assert.strictEqual(decisionOf(await shell(`jq . /tmp/s.json > "${userSettingsPath(sandbox.home)}"`, os.tmpdir())), 'ask');
  });
  test('HK-R12-33 python in the config repo reading eval output and writing /tmp', async () => {
    const command = "python3 - <<'EOF'\nimport json\nr = json.load(open('evals/results.json'))\nopen('/tmp/s', 'w').write(str(len(r)))\nEOF";
    assert.strictEqual(decisionOf(await shell(command, sandbox.path())), undefined);
  });
});
