/**
 * HK-XH: the PreToolUse guards under every payload shape.
 *
 * A host or an MCP tool may name edit arguments differently, batch them, or
 * report the resolved path of a symlinked ~/.claude. Each of those silently defeated the
 * guards before, so each gets a case here.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');

const CONFIG_GUARD = path.join(__dirname, '..', process.env.CONFIG_GUARD_FILE || 'config-edit-guard.js');
const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const MANAGED_FILE = 'rules/testing.md';

/** A home whose .claude is a symlink, mirroring the installed layout */
function createLinkedSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-xhost-'));
  const home = path.join(root, 'home');
  const repo = path.join(root, 'Development', 'claude-setup');
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(path.join(repo, 'rules'), { recursive: true });
  fs.writeFileSync(path.join(repo, MANAGED_FILE), '# Testing\n');
  fs.symlinkSync(repo, path.join(home, '.claude'), 'dir');
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.AGENT_CONFIG_DIR;
  return {
    repo,
    env,
    linkedPath: path.join(home, '.claude', MANAGED_FILE),
    realPath: path.join(repo, MANAGED_FILE),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

describe('HK-XH cross-host guards', () => {
  let sandbox;

  before(() => {
    sandbox = createLinkedSandbox();
  });
  after(() => sandbox.cleanup());

  const guard = (toolInput, toolName = 'create_file') =>
    runHook(CONFIG_GUARD, {
      stdin: { hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: toolInput },
      env: sandbox.env,
    });

  const asks = result => result.code === 0 && result.json?.hookSpecificOutput?.permissionDecision === 'ask';

  test('HK-XH-01 asks before a managed file addressed by the symlinked path', async () => {
    assert.ok(asks(await guard({ file_path: sandbox.linkedPath })));
  });

  test('HK-XH-02 asks before a managed file addressed by its resolved real path', async () => {
    assert.ok(asks(await guard({ file_path: sandbox.realPath })), 'a tool may report the real path; the guard must follow the symlink');
  });

  test('HK-XH-03 asks before a managed file named with the camelCase key', async () => {
    assert.ok(asks(await guard({ filePath: sandbox.realPath })));
  });

  test('HK-XH-04 asks before a batch edit that hides a managed file among safe ones', async () => {
    const result = await guard({
      replacements: [
        { filePath: path.join(sandbox.repo, 'scripts', 'ok.js') },
        { filePath: sandbox.realPath },
      ],
    });
    assert.ok(asks(result));
  });

  test('HK-XH-05 allows a batch that touches only safe files', async () => {
    const { code } = await guard({
      replacements: [{ filePath: path.join(sandbox.repo, 'scripts', 'ok.js') }],
    });
    assert.strictEqual(code, 0);
  });

  test('HK-XH-06 allows files outside the config repo', async () => {
    const { code } = await guard({ filePath: '/tmp/some-project/rules/testing.md' });
    assert.strictEqual(code, 0);
  });

  test('HK-XH-07 states the ask decision both hosts read, with the reason', async () => {
    const { json } = await guard({ filePath: sandbox.realPath });
    assert.strictEqual(json?.hookSpecificOutput?.permissionDecision, 'ask');
    assert.match(json.hookSpecificOutput.permissionDecisionReason, /improve-claude/);
  });

  test('HK-XH-08 git guardrail reads the command and denies with a reason', async () => {
    const { code, stderr } = await runHook(GIT_GUARD, {
      stdin: { hook_event_name: 'PreToolUse', tool_name: 'run_in_terminal', tool_input: { command: 'git reset --hard origin main' } },
      env: sandbox.env,
    });
    assert.strictEqual(code, 2);
    assert.match(stderr, /BLOCKED/);
  });

  test('HK-XH-09 git guardrail ignores payloads that run no command', async () => {
    const { code } = await runHook(GIT_GUARD, {
      stdin: { hook_event_name: 'PreToolUse', tool_name: 'editFiles', tool_input: { filePath: '/tmp/a.md' } },
      env: sandbox.env,
    });
    assert.strictEqual(code, 0, 'a read never needs the guard');
  });

  test('HK-XH-10 lets a read reach a managed file so its skill can load', async () => {
    const { code } = await guard({ filePath: sandbox.realPath }, 'read_file');
    assert.strictEqual(code, 0, 'a skill loads by reading its SKILL.md');
  });

  test('HK-XH-11 lets a listing reach the managed directories', async () => {
    const { code } = await guard({ path: path.join(sandbox.repo, 'rules') }, 'list_dir');
    assert.strictEqual(code, 0);
  });

  test('HK-XH-12 lets an unrecognised tool read a managed file', async () => {
    const { code } = await guard({ filePath: sandbox.realPath }, 'some_future_read_tool');
    assert.strictEqual(code, 0, 'a tool carrying only a path cannot be editing it');
  });

  test('HK-XH-13 still asks before an unrecognised tool that carries replacement text', async () => {
    const result = await guard(
      { filePath: sandbox.realPath, content: '# hijacked\n' },
      'some_future_write_tool'
    );
    assert.ok(asks(result));
  });
});
