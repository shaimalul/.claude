/**
 * HK-GA: git-guardrails.js - commits and GitHub writes need the user's yes;
 * pushes and permanent deletions through gh or MCP are denied, like git reset --hard.
 * Contract: exit 0 with permissionDecision "ask" puts the call in front of the
 * user; exit 2 denies; no decision leaves the host's normal flow.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'git-guardrails.js');

const runShell = command => runHook(HOOK, { stdin: preToolUse('Bash', { command }) });
const runTool = (toolName, input = {}) => runHook(HOOK, { stdin: preToolUse(toolName, input) });
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision ?? result.json?.hookSpecificOutput?.permissionDecision;

const ASKS_SHELL = [
  'git rebase main',
  'git -C ~/.claude cherry-pick abc123',
  'git add -A && git merge feat/x',
  'gh pr close 12',
  'gh api -X PATCH repos/owner/repo -f description=x',
];

const DENIES_SHELL = ['gh repo delete owner/repo --yes', 'gh api -X DELETE repos/owner/repo/branches/x', 'gh pr merge 12 --squash'];

const ASKS_TOOLS = ['github-mcp-server-create_pull_request', 'github-mcp-server-add_issue_comment', 'mcp_github_update_pull_request'];

const DENIES_TOOLS = [
  'github-mcp-server-push_files',
  'github-mcp-server-create_or_update_file',
  'github-mcp-server-delete_file',
  'github-mcp-server-merge_pull_request',
  'mcp_github_delete_repository',
];

describe('HK-GA git-guardrails asks before commits and GitHub writes', () => {
  ASKS_SHELL.forEach((command, index) => {
    test(`HK-GA-0${index + 1} asks before: ${command}`, async () => {
      const result = await runShell(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  ASKS_TOOLS.forEach((toolName, index) => {
    test(`HK-GA-1${index} asks before the ${toolName} tool`, async () => {
      const result = await runTool(toolName, { owner: 'o', repo: 'r' });
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  DENIES_SHELL.forEach((command, index) => {
    test(`HK-GA-3${index} denies: ${command}`, async () => {
      assert.strictEqual((await runShell(command)).code, 2);
    });
  });

  DENIES_TOOLS.forEach((toolName, index) => {
    test(`HK-GA-4${index} denies the ${toolName} tool`, async () => {
      assert.strictEqual((await runTool(toolName, { owner: 'o', repo: 'r' })).code, 2);
    });
  });

  test('HK-GA-20 leaves a GitHub read tool alone', async () => {
    const result = await runTool('github-mcp-server-get_file_contents', { owner: 'o', repo: 'r', path: 'README.md' });
    assert.strictEqual(result.code, 0);
    assert.strictEqual(decisionOf(result), undefined);
  });

  test('HK-GA-21 leaves a command that only mentions commit alone', async () => {
    const result = await runShell('git log --grep commit --oneline');
    assert.strictEqual(result.code, 0);
    assert.strictEqual(decisionOf(result), undefined);
  });

  test('HK-GA-22 treats a heredoc body as data', async () => {
    const result = await runShell("cat > notes.md <<'EOF'\nWe never git reset --hard --force here.\nEOF");
    assert.strictEqual(result.code, 0);
  });

  test('HK-GA-23 still blocks a heredoc a shell runs', async () => {
    const result = await runShell("bash <<'EOF'\ngit reset --hard --force\nEOF");
    assert.strictEqual(result.code, 2);
  });

  test('HK-GA-24 a deny still wins over an ask in the same command', async () => {
    const result = await runShell('git commit -m x && git reset --hard');
    assert.strictEqual(result.code, 2);
  });
});
