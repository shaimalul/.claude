/**
 * HK-CR: edit-content-guard.js command rules - Python runs inside a
 * virtualenv, a credential is never captured into a shell variable, and a
 * commit message follows the Conventional Commits format.
 * Contract: exit 2 with a reason on a violation; exit 0 otherwise.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'edit-content-guard.js');

describe('HK-CR command rules', () => {
  let sandbox;
  let project;

  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
    project = path.join(sandbox.home, 'svc');
    fs.mkdirSync(project, { recursive: true });
    fs.writeFileSync(path.join(project, 'pyproject.toml'), '[project]\nname = "svc"\n');
  });
  afterEach(() => sandbox.cleanup());

  const run = (command, cwd = project) =>
    runHook(HOOK, { stdin: preToolUse('bash', { command }, { cwd, session_id: sandbox.sessionId }), env: { ...sandbox.env, VIRTUAL_ENV: '' } });

  const expectDenied = async (command, pattern, cwd) => {
    const result = await run(command, cwd);
    assert.strictEqual(result.code, 2, `${command} should be denied`);
    if (pattern) assert.match(result.stderr, pattern);
  };
  const expectAllowed = async (command, cwd) => {
    const result = await run(command, cwd);
    assert.strictEqual(result.code, 0, `${command} should run: ${result.stderr}`);
  };

  test('HK-CR-01 denies pip install and project Python outside a virtualenv', async () => {
    await expectDenied('pip install requests', /virtualenv/);
    await expectDenied('python3 -m pip install -r requirements.txt');
    await expectDenied('python app.py');
    await expectDenied('python3 -m pytest');
  });

  test('HK-CR-02 allows Python through the project tool or an activated virtualenv', async () => {
    await expectAllowed('poetry run python app.py');
    await expectAllowed('uv run pytest');
    await expectAllowed('source .venv/bin/activate && pip install -r requirements.txt && python app.py');
    await expectAllowed('.venv/bin/python app.py');
    await expectAllowed('python3 -m venv .venv');
    await expectAllowed('python3 -c "import json; print(1)"');
    await expectAllowed('python3 --version');
    await expectAllowed('python3 ~/.claude/skills/html-report/scripts/check.py report.html');
  });

  test('HK-CR-02b needs the activation before the Python it covers, and only the real config folder is exempt', async () => {
    await expectDenied('pip install x; source .venv/bin/activate');
    await expectDenied('echo ". /bin/activate"; pip install x');
    await expectDenied('python3 /tmp/evil/.claude/run.py');
  });

  test('HK-CR-03 leaves Python alone outside a Python project', async () => {
    const plain = path.join(sandbox.home, 'notes');
    fs.mkdirSync(plain);
    await expectAllowed('python3 script.py', plain);
  });

  test('HK-CR-03b checks the folder the command cds into, not the folder the shell starts in', async () => {
    const plain = path.join(sandbox.home, 'notes');
    fs.mkdirSync(plain);
    await expectDenied(`cd ${project} && python3 main.py`, /Bare python/, plain);
    await expectDenied('cd svc && python3 main.py', /Bare python/, sandbox.home);
    await expectAllowed(`cd ${plain} && python3 script.py`, project);
  });

  test('HK-CR-04 denies capturing a credential into a shell variable', async () => {
    await expectDenied('TOKEN=$(gh auth token)', /variable/);
    await expectDenied('export GH_TOKEN="$(gh auth token)"; gh api user');
    await expectDenied('KEY=`grep _authToken ~/.npmrc | cut -d= -f2`');
  });

  test('HK-CR-04b denies the other ways to capture a credential', async () => {
    const sub = ['$', '(gh auth token)'].join('');
    for (const command of [
      `AUTH="Bearer ${sub}"`,
      `ARGS=(-H "Authorization: token ${sub}")`,
      `read -r T <<< "${sub}"`,
      'read -r T < <(gh auth token)',
      'gh auth token | read -r T',
      `printf -v T %s "${sub}"`,
      'mapfile -t T < <(gh auth token)',
      `(T=${sub}; curl -H "x: $T" https://api.github.com)`,
      `T=${sub} # keep it`,
      `T=${sub} 2>/dev/null`,
      `T=${sub} OWNER=me`,
      'T=$(grep oauth_token ~/.config/gh/hosts.yml)',
      'T=$(jq -r .access_token creds.json)',
    ]) await expectDenied(command);
  });

  test('HK-CR-05 allows passing a credential to one command as a prefix', async () => {
    await expectAllowed('GITHUB_TOKEN="$(gh auth token)" npm view react version');
    await expectAllowed('VERSION=$(node -p "require(\'./package.json\').version")');
    await expectAllowed('N=$(grep -c token server.log)');
    await expectAllowed('curl -H "Authorization: token $(gh auth token)" https://api.github.com/user');
  });

  test('HK-CR-06 denies a commit message outside the Conventional Commits format', async () => {
    await expectDenied('git commit -m "Updated the readme"', /<type>: <description>/);
    await expectDenied('git commit -m "feat: added login"', /imperative/);
    await expectDenied('git commit -m "Feat: add login"');
    await expectDenied(`git commit -m "fix: ${'x'.repeat(70)}"`, /60/);
    await expectDenied('git commit -m "fix: guard empty input" -m "Co-authored-by: Bot <bot@example.com>"', /signature/);
    await expectDenied('git add a && git commit -m "feat: add a" && git add b && git commit -m "Updated b"', /Updated b/);
  });

  test('HK-CR-08 denies npm publish while the emitted types name an undeclared module', async () => {
    const lib = path.join(sandbox.home, 'lib');
    fs.mkdirSync(path.join(lib, 'dist'), { recursive: true });
    fs.writeFileSync(path.join(lib, 'package.json'), JSON.stringify({ name: 'lib' }));
    fs.writeFileSync(path.join(lib, 'dist', 'index.d.ts'), "export declare const p: () => import('vite').Plugin;\n");
    await expectDenied('npm publish', /vite/, lib);
    fs.writeFileSync(path.join(lib, 'package.json'), JSON.stringify({ name: 'lib', peerDependencies: { vite: '^5' } }));
    await expectAllowed('npm publish --dry-run', lib);
  });

  test('HK-CR-08b reads only the build output, and an @types package declares its module', async () => {
    const lib = path.join(sandbox.home, 'lib2');
    fs.mkdirSync(path.join(lib, 'dist'), { recursive: true });
    fs.mkdirSync(path.join(lib, 'fixtures'), { recursive: true });
    fs.writeFileSync(path.join(lib, 'package.json'), JSON.stringify({ name: 'lib2', types: 'dist/index.d.ts', dependencies: { '@types/express': '^4' } }));
    fs.writeFileSync(path.join(lib, 'dist', 'index.d.ts'), "import type { Request } from 'express';\n");
    fs.writeFileSync(path.join(lib, 'fixtures', 'sample.d.ts'), "import type { X } from 'not-declared';\n");
    await expectAllowed('npm publish', lib);
  });

  test('HK-CR-07 accepts a well-formed message and commits it cannot read', async () => {
    await expectAllowed('git commit -m "fix: guard empty input"');
    await expectAllowed('git add -A && git commit -am "feat(auth): add login endpoint"');
    await expectAllowed('git commit --amend --no-edit');
    await expectAllowed('git commit -F msg.txt');
    await expectAllowed('git commit -m "$MSG"');
    await expectAllowed('git commit -m "revert: undo the cache change"');
  });
});
