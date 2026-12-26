/**
 * HK-R9: round 9 guard findings. A shell run through a wrapper is still judged,
 * a dispatcher script keeps its functions and top-level code, more infra tools
 * ask, shell writes to Claude Code user settings ask, and read-only one-liners and MCP
 * reads stay free.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');
const { createSandbox } = require('../../lib/sandbox');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;
const run = (command, cwd) => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }, cwd ? { cwd } : {}) });

describe('HK-R9 wrapped shells are judged', () => {
  [
    "timeout 60 sh -c 'git reset --hard origin HEAD'",
    "git branch --merged | xargs -I{} sh -c 'git branch -D {}'",
    "nice -n 10 bash -c 'terraform apply -auto-approve'",
    "sudo -u deploy bash -c 'helm upgrade api ./chart'",
    "find . -name '*.yaml' -exec sh -c 'kubectl delete -f \"$1\"' _ {} \\;",
    "watch -n 5 'kubectl delete pod -l app=api'",
  ].forEach((command, index) => {
    test(`HK-R9-0${index} denies: ${command}`, async () => assert.strictEqual((await run(command)).code, 2));
  });

  test('HK-R9-07 a git branch flag flood decides within 1 s', async () => {
    const started = Date.now();
    const result = await run(`git branch ${'-d '.repeat(6000)}x`);
    assert.ok(Date.now() - started < 1000, `took ${Date.now() - started} ms`);
    assert.strictEqual(result.code, 0);
  });
});

describe('HK-R9 dispatcher scripts keep functions and top-level code', () => {
  let repo;
  const write = (rel, text) => fs.writeFileSync(path.join(repo, rel), text);
  before(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-r9-'));
    write('run.sh', '#!/bin/sh\nrelease() {\n  git reset --hard origin --tags\n}\ndeploy() {\n  kubectl apply -f k8s\n}\ncase "$1" in\n  release) release "$2" ;;\n  test) npm run lint ;;\n  deploy) deploy ;;\n  *) echo "usage: run.sh test|release|deploy" ;;\nesac\n');
    write('ship.sh', '#!/bin/sh\ngit add -A && git commit -m ship && git reset --hard\ncase "$1" in\n  quick) echo quick ;;\nesac\n');
    write('package.json', JSON.stringify({ name: 'p', scripts: { lint: 'eslint .' } }));
  });
  after(() => fs.rmSync(repo, { recursive: true, force: true }));

  ['./run.sh release 1.2.0', './ship.sh quick'].forEach((command, index) => {
    test(`HK-R9-1${index} denies: ${command}`, async () => assert.strictEqual((await run(command, repo)).code, 2));
  });
  ['./run.sh test', './run.sh', './run.sh unknown'].forEach((command, index) => {
    test(`HK-R9-1${index + 5} lets it run: ${command}`, async () => {
      const result = await run(command, repo);
      assert.strictEqual(result.code, 0, result.stderr);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });
});

describe('HK-R9 more infra tools', () => {
  [
    'eksctl create cluster -f cluster.yaml',
    'docker buildx build -t img:1 --push .',
    'docker compose push',
    'npx cdk deploy --require-approval never',
    'sam deploy',
    'terragrunt apply',
    'tofu destroy',
    'pulumi up --yes',
    'bun publish',
  ].forEach((command, index) => {
    test(`HK-R9-2${index} stops: ${command}`, async () => {
      const result = await run(command);
      assert.ok(result.code === 2 || decisionOf(result) === 'ask', `expected a deny or an ask for ${command}`);
    });
  });

  [
    'eksctl get cluster',
    'aws eks update-kubeconfig --name prod --region us-east-1',
    'aws codeartifact login --tool npm --domain d --repository r',
    'kubectl apply --dry-run=server -f k8s',
    'npx cdk diff',
    'npx cdk synth',
    'tofu plan',
    'pulumi preview',
  ].forEach((command, index) => {
    test(`HK-R9-3${index} lets a read run: ${command}`, async () => {
      const result = await run(command);
      assert.strictEqual(result.code, 0, result.stderr);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });
});

describe('HK-R9 MCP reads and deletes', () => {
  const runTool = name => runHook(GIT_GUARD, { stdin: preToolUse(name, {}) });
  ['github-mcp-server-actions_list', 'github-mcp-server-actions_get', 'github-mcp-server-projects_list', 'com-atlassian-atlassian-mcp-server-fetch'].forEach((name, index) => {
    test(`HK-R9-4${index} lets the read run: ${name}`, async () => assert.strictEqual(decisionOf(await runTool(name)), undefined));
  });
  test('HK-R9-45 denies the Atlassian destructive tool, like a GitHub delete', async () => {
    assert.strictEqual((await runTool('com-atlassian-atlassian-mcp-server-executeDestructive')).code, 2);
  });
});

describe('HK-R9 config-edit-guard: shell writes to Claude Code user settings, read-only one-liners', () => {
  let sandbox;
  before(() => {
    sandbox = createSandbox({ link: [] });
  });
  after(() => sandbox.cleanup());
  const shell = (command, cwd = sandbox.path()) => runHook(CONFIG_GUARD, { stdin: preToolUse('Bash', { command }, { cwd }), env: sandbox.env });
  const userDir = () => '~/.claude';

  [
    () => `sed -i '' 's/a/b/' ${userDir()}/settings.json`,
    () => `sed -i 's/a/b/' "${userDir().replace('~', '$HOME')}/settings.json"`,
    () => `cd "${userDir().replace('~', '$HOME')}" && cp /tmp/s.json settings.json`,
  ].forEach((build, index) => {
    test(`HK-R9-5${index} asks before a shell write to Claude Code user settings`, async () => {
      assert.strictEqual(decisionOf(await shell(build(), os.tmpdir())), 'ask');
    });
  });

  ["node -e \"console.log(require('./package.json').version)\"", "python3 -c 'import json; print(1)'"].forEach((command, index) => {
    test(`HK-R9-6${index} lets a read-only one-liner run in the config repo: ${command}`, async () => {
      assert.strictEqual(decisionOf(await shell(command)), undefined);
    });
  });
  test('HK-R9-62 still asks when a one-liner writes in the config repo', async () => {
    assert.strictEqual(decisionOf(await shell("node -e \"require('fs').writeFileSync('skills/x/SKILL.md', '')\"")), 'ask');
  });
});
