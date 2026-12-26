/**
 * HK-UA: an "ask" is a checkpoint only where a person sees it. A session that
 * approves every prompt on its own (bypassPermissions, dontAsk) is the user's
 * choice to work without prompts, so an ask-list step runs there. The deny list
 * holds in every session, and so does a command too long to check against it.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const GIT_GUARD = path.join(__dirname, '..', 'git-guardrails.js');
const CONFIG_GUARD = path.join(__dirname, '..', 'config-edit-guard.js');
const UNATTENDED = { permission_mode: 'bypassPermissions' };
const CONFLUENCE_EDIT = { contentId: '1', edits: [{ name: 'deleteNode' }] };
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;

describe('HK-UA asks in sessions that approve every prompt', () => {
  let sandbox;
  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
  });
  afterEach(() => sandbox.cleanup());

  const runGit = (command, overrides) => runHook(GIT_GUARD, { stdin: preToolUse('Bash', { command }, overrides), env: sandbox.env });
  const editConfig = (relative, overrides) =>
    runHook(CONFIG_GUARD, { stdin: preToolUse('Edit', { file_path: sandbox.path(relative) }, overrides), env: sandbox.env });
  const updateConfluence = (guard, overrides) =>
    runHook(guard, { stdin: preToolUse('mcp__atlassian__updateConfluencePage', CONFLUENCE_EDIT, overrides), env: sandbox.env });
  const assertRuns = result => {
    assert.strictEqual(result.code, 0, result.stderr);
    assert.strictEqual(decisionOf(result), undefined);
  };

  ['default', 'acceptEdits', 'auto', 'plan', undefined].forEach((permission_mode, index) => {
    test(`HK-UA-0${index + 1} ${permission_mode} mode still gets the ask`, async () => {
      assert.strictEqual(decisionOf(await runGit('git rebase main', { permission_mode })), 'ask');
      assert.strictEqual(decisionOf(await editConfig('skills/x/SKILL.md', { permission_mode })), 'ask');
    });
  });

  test('HK-UA-10 a managed config edit runs where no one would see the prompt', async () => {
    assertRuns(await editConfig('skills/x/SKILL.md', UNATTENDED));
  });

  test('HK-UA-11 a command too long to check against the deny list is denied when no one would see the ask', async () => {
    const result = await runGit(`git commit -m "${'x'.repeat(21000)}"`, UNATTENDED);
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /approves every prompt/);
  });

  test('HK-UA-12 the deny list holds, and the reason reaches the agent on stderr', async () => {
    const result = await runGit('git reset --hard origin main', UNATTENDED);
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /git reset --hard/);
  });

  test('HK-UA-13 a Confluence update runs through both guards unattended', async () => {
    assertRuns(await updateConfluence(CONFIG_GUARD, UNATTENDED));
    assertRuns(await updateConfluence(GIT_GUARD, UNATTENDED));
  });

  test('HK-UA-14 with prompts, a Confluence update is asked about once, as an Atlassian write', async () => {
    assertRuns(await updateConfluence(CONFIG_GUARD));
    const result = await updateConfluence(GIT_GUARD);
    assert.strictEqual(decisionOf(result), 'ask');
    assert.match(result.json.hookSpecificOutput.permissionDecisionReason, /writes to Atlassian/);
  });

  test('HK-UA-16 a script too large to check against the deny list is denied', async () => {
    const scripts = { release: 'git reset --hard --tags' };
    sandbox.write('work/package.json', JSON.stringify({ name: 'p', description: 'x'.repeat(25000), scripts }));
    const result = await runGit('npm run release', { ...UNATTENDED, cwd: sandbox.path('work') });
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /could not check this step against the deny list/);
  });

  test('HK-UA-17 a script that only might run a denied command is denied', async () => {
    const body = 'if [ "${1:-plan}" = apply ]; then\n  terraform apply -auto-approve\nelse\n  terraform plan\nfi\n';
    sandbox.write('work/if-dispatch.sh', `#!/bin/sh\n${body}`);
    const result = await runGit('./if-dispatch.sh "$MODE"', { ...UNATTENDED, cwd: sandbox.path('work') });
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /could not check this step against the deny list/);
  });
});
