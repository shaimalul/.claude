/**
 * HK-R11: round 11 guard findings. Quoted text that never runs is data,
 * dispatchers inside functions and `if` blocks are narrowed or softened,
 * everyday git and read-only code in ~/.claude stay free, and more deploy
 * tools ask.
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
const expectFree = async (command, cwd) => {
  const result = await run(command, cwd);
  assert.strictEqual(result.code, 0, result.stderr);
  assert.strictEqual(decisionOf(result), undefined, command);
};

describe('HK-R11 quoted text that never runs is data', () => {
  [
    "git commit -m 'fix(guard): ask before `git reset --hard` in scripts'",
    "gh issue comment 3 --body 'Fixed: `helm uninstall` now prompts'",
    'git commit -m "docs: never run \\`git reset --hard\\` here"',
    "python3 -c \"import re; print(re.findall(r'git reset --hard', open('docs/a.md').read()))\"",
    "perl -ne 'print if /kubectl delete/' notes.md",
    "python3 - <<'PY'\ntext = open('a.md').read()\nprint('git reset --hard' in text)\nPY",
  ].forEach((command, index) => {
    test(`HK-R11-0${index} does not deny: ${command.split('\n')[0]}`, async () => assert.notStrictEqual((await run(command)).code, 2));
  });

  ['git commit -m "$(git reset --hard origin main)"', "python3 -c \"import os; os.system('git reset --hard origin main')\"", "node -e \"require('child_process').execSync('git reset --hard')\""].forEach((command, index) => {
    test(`HK-R11-1${index} still denies code that runs it: ${command}`, async () => assert.strictEqual((await run(command)).code, 2));
  });
});

describe('HK-R11 dispatchers inside functions and if blocks', () => {
  let repo;
  const write = (rel, text) => fs.writeFileSync(path.join(repo, rel), text);
  before(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-r11-'));
    write('main-case.sh', '#!/bin/sh\nmain() {\n  case "${1:-}" in\n    test) npm run lint ;;\n    deploy) kubectl apply -f k8s ;;\n  esac\n}\nmain "$@"\n');
    write('if-dispatch.sh', '#!/bin/sh\nif [ "${1:-plan}" = apply ]; then\n  terraform apply -auto-approve\nelse\n  terraform plan\nfi\n');
    write('package.json', JSON.stringify({ name: 'p', scripts: { lint: 'eslint .' } }));
  });
  after(() => fs.rmSync(repo, { recursive: true, force: true }));

  test('HK-R11-20 lets the harmless branch of a main() dispatcher run', async () => expectFree('./main-case.sh test', repo));
  test('HK-R11-21 denies the deploy branch of a main() dispatcher', async () => assert.strictEqual((await run('./main-case.sh deploy', repo)).code, 2));
  test('HK-R11-22 an if dispatch on $1 asks rather than denies its read path', async () => {
    const result = await run('./if-dispatch.sh plan', repo);
    assert.strictEqual(result.code, 0, result.stderr);
  });
});

describe('HK-R11 more deploy tools ask', () => {
  ['npx serverless deploy --stage prod', 'sls remove', 'npx sst deploy', 'amplify publish', 'helmfile apply', 'argocd app sync api', 'vercel deploy --prod', 'npx wrangler deploy', 'gcloud run services delete api', 'az group delete -n rg'].forEach(
    (command, index) => {
      test(`HK-R11-3${index} stops: ${command}`, async () => {
        const result = await run(command);
        assert.ok(result.code === 2 || decisionOf(result) === 'ask', command);
      });
    }
  );
  ['sls info', 'helmfile diff', 'argocd app get api', 'gcloud run services list', 'az group list', 'vercel ls'].forEach((command, index) => {
    test(`HK-R11-4${index} lets a read run: ${command}`, async () => expectFree(command));
  });
});

describe('HK-R11 config-edit-guard in ~/.claude', () => {
  let sandbox;
  before(() => {
    sandbox = createSandbox({ link: [] });
  });
  after(() => sandbox.cleanup());
  const shell = (command, cwd = sandbox.path()) => runHook(CONFIG_GUARD, { stdin: preToolUse('Bash', { command }, { cwd }), env: sandbox.env });

  ['git checkout -b feat/x', 'git switch -c feat/x', 'git reset', 'git reset HEAD README.md', 'git apply --check fix.patch', "node -e \"console.log(/a/.exec('a'))\"", "node -e \"console.log(require('child_process').execSync('git status').toString())\"", "python3 - <<'PY'\nimport json\nwith open('/tmp/out.json', 'w') as f: json.dump({}, f)\nPY"].forEach(
    (command, index) => {
      test(`HK-R11-5${index} lets it run in the config repo: ${command.split('\n')[0]}`, async () => assert.strictEqual(decisionOf(await shell(command)), undefined));
    }
  );
  test('HK-R11-60 lets a plain read of Claude Code user settings run', async () => {
    assert.strictEqual(decisionOf(await shell(`cat "${userSettingsPath(sandbox.home)}"`, os.tmpdir())), undefined);
  });
  test('HK-R11-61 still asks before git checkout of files in the config repo', async () => {
    assert.strictEqual(decisionOf(await shell('git checkout -- skills/x/SKILL.md')), 'ask');
  });
});
