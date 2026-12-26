/**
 * HK-CC: the guards under Claude Code. An ask is shown as a prompt. In
 * bypassPermissions or dontAsk no one sees a prompt, so an ask-list step runs
 * and the deny list still holds. Claude Code's user
 * settings.json switches hooks on and off, so a write to it is asked about.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;

describe('HK-CC guards under Claude Code', () => {
  let sandbox;
  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
  });
  afterEach(() => sandbox.cleanup());

  const runGit = (command, permission_mode) =>
    runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }, { session_id: 'claude-session', permission_mode }), env: sandbox.env });

  test('HK-CC-01 default mode: a history rewrite gets the ask, which Claude Code shows as a prompt', async () => {
    assert.strictEqual(decisionOf(await runGit('git rebase main', 'default')), 'ask');
  });

  ['bypassPermissions', 'dontAsk'].forEach((mode, index) => {
    test(`HK-CC-0${2 + index} ${mode}: a commit runs with no prompt`, async () => {
      const result = await runGit('git commit -m wip', mode);
      assert.strictEqual(result.code, 0, result.stderr);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });

  test('HK-CC-04 a hard reset is denied in every mode', async () => {
    assert.strictEqual((await runGit('git reset --hard', 'bypassPermissions')).code, 2);
    assert.strictEqual((await runGit('git reset --hard', 'default')).code, 2);
  });

  const runTool = (tool_name, permission_mode = 'default') =>
    runHook(GIT_GUARD, { stdin: preToolUse(tool_name, {}, { session_id: 'claude-session', permission_mode }), env: sandbox.env });

  test('HK-CC-07 a Context7 docs lookup is not a GitHub write, though its server name holds github', async () => {
    const result = await runTool('mcp__io-github-upstash-context7__query-docs', 'bypassPermissions');
    assert.strictEqual(result.code, 0);
    assert.strictEqual(decisionOf(result), undefined);
  });

  test('HK-CC-08 a GitHub MCP write under its Claude Code name is asked about, and a push tool is denied', async () => {
    assert.strictEqual(decisionOf(await runTool('mcp__github-mcp-server__create_pull_request')), 'ask');
    assert.strictEqual((await runTool('mcp__github-mcp-server__push_files')).code, 2);
    assert.strictEqual((await runTool('mcp__github-mcp-server__pull_request_read')).code, 0);
  });

  test('HK-CC-05 an edit to Claude Code user settings.json is asked about', async () => {
    const file = path.join(sandbox.home, '.claude', 'settings.json');
    const result = await runHook(CONFIG_GUARD, { stdin: preToolUse('Write', { file_path: file, content: '{}' }), env: sandbox.env });
    assert.strictEqual(decisionOf(result), 'ask');
    assert.match(result.stderr, /settings\.json/);
  });

  test('HK-CC-06 a shell write to Claude Code user settings.json is asked about', async () => {
    const result = await runHook(CONFIG_GUARD, { stdin: preToolUse('Bash', { command: 'echo {} > ~/.claude/settings.json' }), env: sandbox.env });
    assert.strictEqual(decisionOf(result), 'ask');
  });
});
