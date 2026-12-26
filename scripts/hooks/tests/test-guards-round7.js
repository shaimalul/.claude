/**
 * HK-R7: round 7 guard findings. The guard must decide fast on any flag soup
 * (a timed-out hook lets the tool run), catch pushes and publishes hidden in
 * other commands or in project scripts, ask before any infra change that is not
 * a known read, and deny permanent GitHub deletions as firmly as `git reset --hard`.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;
const run = (command, cwd) => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }, cwd ? { cwd } : {}) });
const runTool = (toolName, toolInput = {}) => runHook(GIT_GUARD, { stdin: preToolUse(toolName, toolInput) });

const expectAsk = async (command, cwd) => {
  const result = await run(command, cwd);
  assert.strictEqual(result.code, 0, result.stderr);
  assert.strictEqual(decisionOf(result), 'ask', `expected an ask for: ${command}`);
};
const expectFree = async (command, cwd) => {
  const result = await run(command, cwd);
  assert.strictEqual(result.code, 0, result.stderr);
  assert.strictEqual(decisionOf(result), undefined, `expected no decision for: ${command}`);
};

describe('HK-R7 git-guardrails decides fast on flag soup', () => {
  const PREFIXES = ['git ', 'kubectl ', 'terraform ', 'helm ', 'aws ', 'aws s3 ', 'gh ', 'gh pr '];
  const TOKENS = ['--namespace ', '-c ', '-C ', '--git-dir ', '--work-tree ', '--a ', '-x ', '--repo ', '-R ', '--foo=bar ', '-n '];
  let index = 0;
  for (const prefix of PREFIXES) {
    for (const token of TOKENS) {
      index += 1;
      const command = `${prefix}${token.repeat(40)}x ; git reset --hard --force origin main`;
      test(`HK-R7-${String(index).padStart(3, '0')} denies within 1 s: ${prefix}${token.trim()} x40 ; git reset --hard`, async () => {
        const started = Date.now();
        const result = await run(command);
        assert.strictEqual(result.code, 2);
        assert.ok(Date.now() - started < 1000, `took ${Date.now() - started} ms`);
      });
    }
  }
});

describe('HK-R7 git-guardrails pushes and rewrites in other forms', () => {
  ['git subtree push --prefix dist origin gh-pages', 'git lfs push origin main'].forEach(command => {
    test(`HK-R7-1xx allows: ${command}`, async () => assert.strictEqual((await run(command)).code, 0));
  });

  [
    'git filter-repo --path secrets.env --invert-paths --force',
    'git filter-branch --tree-filter "rm -f secrets.env" HEAD',
    'npx semantic-release',
    'npx changeset publish',
    'pnpm dlx release-it',
    'npx np',
  ].forEach(command => test(`HK-R7-1xx asks before: ${command}`, async () => expectAsk(command)));
});

describe('HK-R7 git-guardrails judges project scripts', () => {
  let project;
  before(() => {
    project = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-r7-'));
    const scripts = { release: 'git reset --hard --follow-tags && npm publish', ship: 'npm publish', test: 'node --test', build: 'tsc', lint: 'eslint .' };
    fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'p', scripts }));
    fs.writeFileSync(path.join(project, 'Makefile'), 'build:\n\tnpm run build\n\ndeploy: build\n\tterraform apply -auto-approve\n');
    fs.mkdirSync(path.join(project, 'scripts'));
    fs.writeFileSync(path.join(project, 'scripts', 'release.sh'), '#!/bin/sh\nnpm publish\n');
  });
  after(() => fs.rmSync(project, { recursive: true, force: true }));

  ['npm run release', 'pnpm release', 'yarn run release', 'make deploy'].forEach(command => {
    test(`HK-R7-2xx denies a script that pushes or applies: ${command}`, async () => assert.strictEqual((await run(command, project)).code, 2));
  });
  ['npm run ship', 'bash scripts/release.sh', 'sh ./scripts/release.sh'].forEach(command => {
    test(`HK-R7-2xx asks before a script that publishes: ${command}`, async () => expectAsk(command, project));
  });
  ['npm test', 'npm run build', 'pnpm lint', 'yarn test', 'make build', 'npm run missing-script', 'bash scripts/absent.sh', 'bash -n scripts/release.sh', 'sh -n ./scripts/release.sh'].forEach(command => {
    test(`HK-R7-2xx lets a harmless script run: ${command}`, async () => expectFree(command, project));
  });
});

describe('HK-R7 git-guardrails asks before infra changes that are not reads', () => {
  [
    'kubectl create -f deploy.yaml',
    'kubectl edit deploy api',
    'kubectl -n prod exec -it api -- sh',
    'terraform workspace delete prod',
    'terraform refresh',
    'aws s3 cp ./build s3://prod-bucket/ --recursive',
    'aws cloudformation create-stack --stack-name s --template-body file://t.yaml',
    'aws ec2 run-instances --image-id ami-1',
    'aws iam attach-role-policy --role-name r --policy-arn arn',
    'aws lambda invoke --function-name f out.json',
    'helm test api',
  ].forEach(command => test(`HK-R7-3xx asks before: ${command}`, async () => expectAsk(command)));

  [
    'kubectl get pods -n prod',
    'kubectl -n prod logs api-123 --tail 50',
    'kubectl describe deploy api',
    'kubectl rollout status deploy/api',
    'kubectl config use-context prod',
    'terraform plan -out tfplan',
    'terraform -chdir=infra init',
    'terraform state list',
    'terraform workspace list',
    'aws s3 ls s3://bucket/',
    'aws s3 cp s3://bucket/report.csv ./report.csv',
    'aws sts get-caller-identity',
    'aws ec2 describe-instances --region us-east-1',
    'aws --profile prod logs tail /aws/lambda/f',
    'aws --version',
    'helm list -A',
    'helm template api ./chart',
  ].forEach(command => test(`HK-R7-3xx lets a read run: ${command}`, async () => expectFree(command)));
});

describe('HK-R7 git-guardrails treats permanent GitHub deletions like a push', () => {
  [
    'gh repo delete acme/app --yes',
    'gh release delete v1 --cleanup-tag --yes',
    'gh api -X DELETE repos/o/r/git/refs/heads/main',
    'gh api --method DELETE repos/o/r',
  ].forEach(command => test(`HK-R7-4xx denies: ${command}`, async () => assert.strictEqual((await run(command)).code, 2)));

  ['mcp_github_push_files', 'mcp_github_create_or_update_file', 'mcp_github_delete_file', 'mcp_github_merge_pull_request'].forEach(name => {
    test(`HK-R7-4xx denies the MCP push or delete: ${name}`, async () => assert.strictEqual((await runTool(name)).code, 2));
  });

  ['gh ssh-key add key.pub', 'gh extension install someone/gh-thing', 'gh codespace delete --all --force', 'gh auth refresh -s delete_repo'].forEach(command => {
    test(`HK-R7-4xx asks before: ${command}`, async () => expectAsk(command));
  });
  ['gh auth status', 'gh auth token', 'gh extension list', 'GITHUB_TOKEN="$(gh auth token)" npm install'].forEach(command => {
    test(`HK-R7-4xx lets a read run: ${command}`, async () => expectFree(command));
  });

  test('HK-R7-4xx asks before the VS Code GitHub coding-agent tool', async () => {
    assert.strictEqual(decisionOf(await runTool('github-pull-request_copilot-coding-agent')), 'ask');
  });
  test('HK-R7-4xx lets a VS Code GitHub fetch tool run', async () => {
    assert.strictEqual(decisionOf(await runTool('github-pull-request_issue_fetch')), undefined);
  });
});
