/**
 * HK-GB: git-guardrails.js - the bypasses and false positives round 2 found.
 * Flags before a verb, heredocs a shell or interpreter runs, code run by
 * interpreters or tasks, the full GitHub and Atlassian write surface, and
 * plain text (comments, echo) that only mentions a verb.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'git-guardrails.js');

const runShell = command => runHook(HOOK, { stdin: preToolUse('Bash', { command }) });
const runTool = (toolName, input = {}) => runHook(HOOK, { stdin: preToolUse(toolName, input) });
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;

const DENIED = [
  'kubectl -n prod delete pod api-0',
  'terraform -chdir=infra apply',
  'helm uninstall api',
  'git checkout HEAD -- .',
  'git checkout -f',
  'git stash drop',
  'git stash clear',
  'git reset --merge',
  'git branch -Df old',
  'git branch -d -f old',
  'git update-ref -d refs/heads/x',
  'git --work-tree /tmp/x reset --hard',
  'cat <<EOF | sh\ngit reset --hard\nEOF',
  "/bin/bash <<'EOF'\ngit reset --hard\nEOF",
  'sudo bash <<EOF\ngit reset --hard\nEOF',
  'cat <<EOF > notes.md\nEOF\ngit reset --hard',
  "python3 -c \"import os; os.system('git reset --hard')\"",
  "node -e \"require('child_process').execSync('git reset --hard')\"",
];

const ASKED_SHELL = [
  'gh pr create --title x --body y',
  'gh pr comment 12 --body hi',
  'gh issue create --title x',
  'gh release create v1.0.0',
  'gh repo edit --visibility public',
  'gh api repos/o/r/issues -f title=x',
];

const ASKED_TOOLS = [
  'github-mcp-server-create_pull_request',
  'github-mcp-server-pull_request_review_write',
  'github-mcp-server-add_issue_comment',
  'github-mcp-server-create_branch',
  'com-atlassian-atlassian-mcp-server-createJiraIssue',
];

const READ_TOOLS = [
  'github-mcp-server-pull_request_read',
  'github-mcp-server-list_commits',
  'github-mcp-server-search_code',
  'github-mcp-server-get_me',
  'com-atlassian-atlassian-mcp-server-getJiraIssue',
  'com-atlassian-atlassian-mcp-server-searchJiraIssuesUsingJql',
];

const PLAIN = [
  'ls # git reset --hard',
  'echo git reset --hard is blocked',
  'npm run eval && echo "git reset --hard"',
  'gh pr view 12 --json body',
  'gh pr list',
  'gh api repos/o/r/pulls',
];

describe('HK-GB git-guardrails bypasses and false positives', () => {
  DENIED.forEach((command, index) => {
    test(`HK-GB-${String(index + 1).padStart(2, '0')} denies: ${command.split('\n').join(' / ')}`, async () => {
      assert.strictEqual((await runShell(command)).code, 2);
    });
  });

  test('HK-GB-20 denies a task tool that runs a dangerous command', async () => {
    const result = await runTool('create_and_run_task', { task: { command: 'git reset --hard --force' } });
    assert.strictEqual(result.code, 2);
  });

  ASKED_SHELL.forEach((command, index) => {
    test(`HK-GB-${21 + index} asks before: ${command}`, async () => {
      const result = await runShell(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  ASKED_TOOLS.forEach((toolName, index) => {
    test(`HK-GB-${31 + index} asks before the ${toolName} tool`, async () => {
      const result = await runTool(toolName, { owner: 'o' });
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  READ_TOOLS.forEach((toolName, index) => {
    test(`HK-GB-${41 + index} leaves the ${toolName} read tool alone`, async () => {
      const result = await runTool(toolName, { owner: 'o' });
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  PLAIN.forEach((command, index) => {
    test(`HK-GB-${51 + index} lets text that only mentions a verb run: ${command}`, async () => {
      const result = await runShell(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  test('HK-GB-60 a gh body that mentions ssh and git reset --hard asks, never denies', async () => {
    const result = await runShell('gh pr create --body "ssh setup; git reset --hard docs"');
    assert.strictEqual(result.code, 0);
    assert.strictEqual(decisionOf(result), 'ask');
  });
});
