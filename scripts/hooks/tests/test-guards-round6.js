/**
 * HK-R6: round 6 guard findings. Publishing, curl writes to shared APIs, infra
 * write verbs, reads that must stay free (gh flags before the verb, git stash
 * list, a review's python step that only touches review-assets), and git clone
 * into managed config.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;
const run = command => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }) });

describe('HK-R6 git-guardrails', () => {
  const ASKED = [
    'npm publish',
    'pnpm publish --access public',
    'yarn publish',
    'npm version patch',
    'docker push registry.example.com/app:1.0',
    'curl -X POST -H "Authorization: token $(gh auth token)" https://api.github.com/repos/o/r/issues -d \'{"title":"x"}\'',
    'curl -s -X DELETE https://api.github.com/repos/o/r/git/refs/heads/x',
    'curl --data @body.json https://acme.atlassian.net/rest/api/3/issue',
    'aws ecs update-service --cluster c --service s --desired-count 0',
    'aws ssm put-parameter --name x --value y',
    'aws cloudformation deploy --template-file t.yaml --stack-name s',
  ];
  ASKED.forEach((command, index) => {
    test(`HK-R6-${String(index + 1).padStart(2, '0')} asks before: ${command}`, async () => {
      const result = await run(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  const DENIED = ['helm install api ./chart', 'kubectl patch deploy api -p x', 'kubectl set image deploy/api api=img:2', 'kubectl rollout undo deploy/api', 'terraform import aws_s3_bucket.b b'];
  DENIED.forEach((command, index) => {
    test(`HK-R6-${20 + index} denies: ${command}`, async () => {
      assert.strictEqual((await run(command)).code, 2);
    });
  });

  const FREE = [
    'gh pr --repo o/r view 12',
    'gh -R o/r issue list',
    'curl -s https://api.github.com/repos/o/r',
    'docker build -t app .',
    'npm view left-pad version',
  ];
  FREE.forEach((command, index) => {
    test(`HK-R6-${30 + index} lets a read run: ${command}`, async () => {
      const result = await run(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });
});

describe('HK-R6 config-edit-guard', () => {
  let sandbox;
  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
  });
  afterEach(() => sandbox.cleanup());

  const shell = (command, cwd = sandbox.path()) =>
    runHook(CONFIG_GUARD, { stdin: preToolUse('run_in_terminal', { command }, { cwd }), env: sandbox.env });

  test('HK-R6-40 git stash list in the config repo stays free', async () => {
    assert.strictEqual(decisionOf(await shell('git stash list')), undefined);
  });

  test('HK-R6-41 a review step whose python only touches review-assets stays free', async () => {
    const command = `source "${sandbox.path('review-assets/gh_review_paths_1.txt')}"\npython3 - <<'EOF'\nimport json\nprint(json.load(open("${sandbox.path('review-assets/pr_get.json')}")))\nEOF`;
    assert.strictEqual(decisionOf(await shell(command, os.tmpdir())), undefined);
  });

  test('HK-R6-42 git clone into the skills folder asks', async () => {
    const result = await shell(`git clone https://github.com/o/r ${sandbox.path('skills/new-skill')}`, os.tmpdir());
    assert.strictEqual(decisionOf(result), 'ask');
  });
});
