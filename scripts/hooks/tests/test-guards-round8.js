/**
 * HK-R8: round 8 guard findings. A client-side dry run validates manifests
 * without touching a cluster, so devops-agent's required check must run; a
 * dry run that reaches the server or none at all is still a change.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const run = command => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }) });

describe('HK-R8 git-guardrails kubectl dry runs', () => {
  ['kubectl apply --dry-run=client -f .', 'kubectl apply -f deploy.yaml --dry-run=client -o yaml', 'kubectl create deploy api --image=img --dry-run=client -o yaml'].forEach(
    (command, index) => {
      test(`HK-R8-0${index + 1} lets a client-side dry run go: ${command}`, async () => {
        const result = await run(command);
        assert.strictEqual(result.code, 0, result.stderr);
        assert.strictEqual(result.json?.hookSpecificOutput?.permissionDecision, undefined);
      });
    }
  );

  test('HK-R8-10 still denies a real apply chained after a dry run', async () => {
    assert.strictEqual((await run('kubectl apply --dry-run=client -f . && kubectl apply -f .')).code, 2);
  });

  test('HK-R8-11 still denies a dry run of none, which applies', async () => {
    assert.strictEqual((await run('kubectl apply --dry-run=none -f .')).code, 2);
  });

  // A server-side dry run validates against the cluster but changes nothing
  test('HK-R8-12 lets a server-side dry run go', async () => {
    const result = await run('kubectl apply --dry-run=server -f .');
    assert.strictEqual(result.code, 0, result.stderr);
    assert.strictEqual(result.json?.hookSpecificOutput?.permissionDecision, undefined);
  });
});

describe('HK-R8 project scripts: monorepos, make, and dispatchers', () => {
  const fs = require('fs');
  const os = require('os');
  let repo;
  const runIn = command => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }, { cwd: repo }) });
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
    fs.writeFileSync(path.join(repo, rel), text);
  };

  before(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-r8-'));
    write('package.json', JSON.stringify({ name: 'root', workspaces: ['packages/*'], scripts: { test: './run.sh test', lint: 'eslint .' } }));
    write('packages/api/package.json', JSON.stringify({ name: 'api', scripts: { deploy: 'kubectl apply -f k8s && git reset --hard', test: 'node --test' } }));
    write('Makefile', '.PHONY: build deploy\nbuild:\n\tnpm run lint\n\ndeploy: build\n\tkubectl apply -f k8s\n');
    write('ops/Makefile', 'deploy:\n\tterraform apply -auto-approve\n');
    write('run.sh', '#!/bin/sh\ncase "$1" in\n  test)\n    npm run lint\n    ;;\n  deploy)\n    kubectl apply -f k8s\n    ;;\nesac\n');
  });
  after(() => fs.rmSync(repo, { recursive: true, force: true }));

  [
    'cd packages/api && npm run deploy',
    '(cd packages/api && npm run deploy)',
    'npm run deploy -w packages/api',
    'npm --prefix packages/api run deploy',
    'pnpm --filter api deploy',
    'pnpm -C packages/api deploy',
    'yarn workspace api deploy',
    'make -C ops deploy',
    './run.sh deploy',
  ].forEach((command, index) => {
    test(`HK-R8-2${index} denies a script that applies or pushes: ${command}`, async () => assert.strictEqual((await runIn(command)).code, 2));
  });

  [
    'for f in k8s/*.yaml; do kubectl create -f $f; done',
    'timeout 300 terraform refresh',
    '{ kubectl label ns x a=b; }',
    'ls | xargs -n1 kubectl label ns',
    'while read p; do kubectl exec $p -- ls; done < pods.txt',
  ].forEach((command, index) => {
    test(`HK-R8-3${index} asks before an infra change inside shell syntax: ${command}`, async () => {
      const result = await runIn(command);
      assert.strictEqual(result.code, 0, result.stderr);
      assert.strictEqual(result.json?.hookSpecificOutput?.permissionDecision, 'ask');
    });
  });

  [
    'make',
    'make -n deploy',
    './run.sh test',
    'npm test',
    'npm run lint',
    '(cd packages/api && npm test); npm run lint',
    'if true; then npm run lint; fi',
    'pnpm --filter api test',
  ].forEach((command, index) => {
    test(`HK-R8-4${index} lets everyday work run: ${command}`, async () => {
      const result = await runIn(command);
      assert.strictEqual(result.code, 0, result.stderr);
      assert.strictEqual(result.json?.hookSpecificOutput?.permissionDecision, undefined);
    });
  });
});

describe('HK-R8 config-edit-guard covers what switches enforcement on', () => {
  const { createSandbox } = require('../../lib/sandbox');
  const userSettingsPath = home => path.join(home, '.claude', 'settings.json');
  const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
  let sandbox;
  before(() => {
    sandbox = createSandbox({ link: [] });
  });
  after(() => sandbox.cleanup());
  const editOf = filePath => runHook(CONFIG_GUARD, { stdin: preToolUse('Edit', { file_path: filePath }), env: sandbox.env });

  ['scripts/setup.sh', 'scripts/merge-settings.js', 'settings.template.json', 'CLAUDE.md'].forEach((relative, index) => {
    test(`HK-R8-6${index} asks before editing ${relative}`, async () => {
      assert.strictEqual((await editOf(sandbox.path(relative))).json?.hookSpecificOutput?.permissionDecision, 'ask');
    });
  });

  test('HK-R8-65 asks before editing Claude Code user settings, which turn hooks and approvals on', async () => {
    assert.strictEqual((await editOf(userSettingsPath(sandbox.home))).json?.hookSpecificOutput?.permissionDecision, 'ask');
  });

  test('HK-R8-66 leaves a project settings file alone', async () => {
    assert.strictEqual((await editOf(path.join(sandbox.home, 'project', '.claude', 'settings.json'))).json?.hookSpecificOutput?.permissionDecision, undefined);
  });
});
