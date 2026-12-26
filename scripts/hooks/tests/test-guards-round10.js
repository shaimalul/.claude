/**
 * HK-R10: round 10 guard findings. Arguments passed to a package script reach
 * the judged text, exec-style runners are skipped, a dispatcher prunes only the
 * branches its arguments rule out, other infra destroys are denied like
 * terraform's, merges are the user's in every form, and config-edit-guard reads
 * inline code by what it does.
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
const stopped = result => result.code === 2 || decisionOf(result) === 'ask';

describe('HK-R10 script arguments and runners', () => {
  let repo;
  const write = (rel, text) => fs.writeFileSync(path.join(repo, rel), text);
  before(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-r10-'));
    write('package.json', JSON.stringify({ name: 'p', scripts: { cdk: 'cdk', tf: 'terraform', k: 'kubectl', lint: 'eslint .' } }));
    write('infra.sh', '#!/bin/sh\nENV=$1\nACTION=$2\ncase "$ACTION" in\n  plan) terraform plan ;;\n  apply) terraform apply -auto-approve ;;\nesac\n');
    write('deploy.sh', '#!/bin/sh\nwhile [ $# -gt 0 ]; do\n  case "$1" in\n    --env) ENV=$2; shift 2 ;;\n    *) CMD=$1; shift ;;\n  esac\ndone\ncase "$CMD" in\n  apply) kubectl apply -f k8s ;;\n  status) kubectl get pods ;;\nesac\n');
  });
  after(() => fs.rmSync(repo, { recursive: true, force: true }));

  ['npm run cdk deploy', 'npm run cdk -- destroy --force', 'yarn cdk deploy', 'pnpm cdk deploy', 'pnpm exec cdk deploy', 'npm exec -- cdk deploy', 'uv run cdk deploy'].forEach((command, index) => {
    test(`HK-R10-0${index} stops: ${command}`, async () => assert.ok(stopped(await run(command, repo)), command));
  });
  test('HK-R10-07 denies a deny passed through a script alias', async () => {
    assert.strictEqual((await run('npm run tf -- apply -auto-approve', repo)).code, 2);
  });
  ['npm run cdk diff', 'npm run tf -- plan', 'npm run lint -- --fix'].forEach((command, index) => {
    test(`HK-R10-1${index} lets a read through an alias run: ${command}`, async () => {
      const result = await run(command, repo);
      assert.strictEqual(result.code, 0, result.stderr);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  test('HK-R10-20 denies a dispatcher whose case tests the second argument', async () => {
    assert.strictEqual((await run('./infra.sh prod apply', repo)).code, 2);
  });
  test('HK-R10-21 lets the read branch of that dispatcher run', async () => {
    assert.strictEqual(decisionOf(await run('./infra.sh prod plan', repo)), undefined);
  });
  test('HK-R10-22 stops a flag-loop dispatcher it cannot narrow', async () => {
    assert.ok(stopped(await run('./deploy.sh --env prod apply', repo)));
  });
});

describe('HK-R10 destroys and merges', () => {
  ['tofu destroy -auto-approve', 'tofu apply', 'terragrunt run-all destroy', 'pulumi destroy -y', 'npx cdk destroy --force', 'eksctl delete cluster --name prod', 'sam delete --no-prompts', 'gh pr merge 12 --squash', 'gh api -X PUT repos/o/r/pulls/1/merge'].forEach(
    (command, index) => {
      test(`HK-R10-3${index} denies: ${command}`, async () => assert.strictEqual((await run(command)).code, 2));
    }
  );
});

describe('HK-R10 config-edit-guard reads inline code by what it does', () => {
  let sandbox;
  before(() => {
    sandbox = createSandbox({ link: [] });
  });
  after(() => sandbox.cleanup());
  const shell = (command, cwd = os.tmpdir()) => runHook(CONFIG_GUARD, { stdin: preToolUse('Bash', { command }, { cwd }), env: sandbox.env });

  test('HK-R10-40 asks when node builds a path into the config folder and writes', async () => {
    assert.strictEqual(decisionOf(await shell("node -e \"require('fs').writeFileSync(require('os').homedir()+'/.claude/agents/x.md','x')\"")), 'ask');
  });
  test('HK-R10-41 asks when python joins a path into the config folder and writes', async () => {
    assert.strictEqual(decisionOf(await shell("python3 - <<'E'\nfrom pathlib import Path\nPath.home().joinpath('.claude','agents','x.md').write_text('x')\nE")), 'ask');
  });
  test('HK-R10-42 lets python read a file in the config folder', async () => {
    assert.strictEqual(decisionOf(await shell("python3 -c \"import json; print(json.load(open('/tmp/data.json')))\"", sandbox.path())), undefined);
  });
  test('HK-R10-43 lets cp copy out of the config folder', async () => {
    assert.strictEqual(decisionOf(await shell(`cp ${sandbox.path('skills/x/SKILL.md')} /tmp/copy.md`)), undefined);
  });
  test('HK-R10-44 judges a quoted config sub-path by that path, not the whole config folder', async () => {
    const write = sub => `python3 -c 'from pathlib import Path; p = Path.home() / ".claude/${sub}"; p.parent.mkdir(parents=True, exist_ok=True); p.write_text("x")'`;
    assert.strictEqual(decisionOf(await shell(write('agent-memory/app/mastermind-agent.md'))), undefined);
    assert.strictEqual(decisionOf(await shell(write('agents/x.md'))), 'ask');
  });
});
