/**
 * HK-LE: lint-on-edit.js (PostToolUse) and stop-gate.js (Stop).
 * Contract: lint-on-edit exits 0 and answers decision "block" with the problems
 * an edit added as the reason. stop-gate answers decision "block" with the reason while a
 * file the session edited still breaks a rule or a claim has no evidence, and
 * lets the turn end after three blocks in a row.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse, postToolUse, stop } = require('../../lib/hook-payload');

const HOOKS = path.join(__dirname, '..');
const OWN_MODULES = path.join(__dirname, '..', '..', '..', 'node_modules');
const TIMEOUT = 60000;

describe('HK-LE lint hooks', () => {
  let sandbox;
  let project;

  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
    project = path.join(sandbox.home, 'app');
    fs.mkdirSync(path.join(project, 'src'), { recursive: true });
    fs.writeFileSync(path.join(project, 'package.json'), '{ "name": "app" }');
  });
  afterEach(() => sandbox.cleanup());

  const file = name => path.join(project, name);
  const common = extra => ({ cwd: project, session_id: sandbox.sessionId, ...extra });
  const hook = (name, stdin) => runHook(path.join(HOOKS, name), { stdin, env: sandbox.env, timeoutMs: TIMEOUT });
  const contextOf = result => result.json?.reason || '';

  /** Write a file the way an agent does: the guard keeps the baseline, then the tool writes, then lint-on-edit runs */
  async function edit(name, text) {
    const input = { path: file(name), file_text: text };
    await hook('edit-content-guard.js', preToolUse('create', input, common()));
    fs.writeFileSync(file(name), text);
    return hook('lint-on-edit.js', postToolUse('create', input, 'ok', common()));
  }

  const endTurn = (message = 'Finished.', extra = {}) => hook('stop-gate.js', stop(message, common(extra)));

  function writeTranscript(events) {
    const target = path.join(sandbox.home, 'events.jsonl');
    fs.writeFileSync(target, events.map(([type, data]) => JSON.stringify({ type, data })).join('\n'));
    return target;
  }

  test('reports a problem the edit added, with its fix', async () => {
    const result = await edit('src/a.ts', 'export default function a() { return 1; }\n');
    assert.strictEqual(result.code, 0);
    // The PascalCase event the config registers reads only decision and reason, which replace the tool result
    assert.strictEqual(result.json.decision, 'block');
    assert.match(contextOf(result), /edit was applied/);
    assert.match(contextOf(result), /src\/a\.ts:1 no-restricted-exports .*named export/);
  });

  test('says nothing about a problem the file already had', async () => {
    fs.writeFileSync(file('src/a.ts'), 'console.log(1);\n');
    const result = await edit('src/a.ts', 'console.log(1);\nexport const B = 2;\n');
    assert.strictEqual(contextOf(result), '');
  });

  test('compares with the file as it was before the first edit of the session', async () => {
    fs.writeFileSync(file('src/a.ts'), 'export const A = 1;\n');
    await edit('src/a.ts', 'export default 1;\n');
    const second = await edit('src/a.ts', 'export default 1;\nexport const B = 2;\n');
    assert.match(contextOf(second), /no-restricted-exports/);
  });

  test('leaves code in a vendored skill folder unlinted, even when it is its own package', async () => {
    const engine = path.join(sandbox.configDir, 'skills', 'tool', 'vendor', 'engine');
    fs.mkdirSync(path.join(engine, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(engine, 'LICENSE'), 'Apache-2.0\n');
    fs.writeFileSync(path.join(engine, 'package.json'), '{ "name": "engine" }');
    const vendored = path.join(engine, 'bin', 'cli.mjs');
    const input = { path: vendored, file_text: 'export default 1;\n' };
    await hook('edit-content-guard.js', preToolUse('create', input, common()));
    fs.writeFileSync(vendored, input.file_text);
    const result = await hook('lint-on-edit.js', postToolUse('create', input, 'ok', common()));
    assert.strictEqual(contextOf(result), '');
  });

  test('names a file outside the working folder by its full path', async () => {
    const outside = path.join(sandbox.home, 'other', 'src', 'b.ts');
    fs.mkdirSync(path.dirname(outside), { recursive: true });
    fs.writeFileSync(path.join(sandbox.home, 'other', 'package.json'), '{ "name": "other" }');
    const input = { path: outside, file_text: 'export default 1;\n' };
    fs.writeFileSync(outside, input.file_text);
    const result = await hook('lint-on-edit.js', postToolUse('create', input, 'ok', common()));
    assert.match(contextOf(result), new RegExp(`\\n${outside.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:1 `));
  });

  test('exits 0 with no output on input it cannot read', async () => {
    for (const name of ['lint-on-edit.js', 'stop-gate.js']) {
      const result = await runHook(path.join(HOOKS, name), { stdin: undefined, env: sandbox.env });
      assert.strictEqual(result.code, 0, `${name}: ${result.stderr}`);
    }
  });

  test('reads the camelCase payload shape', async () => {
    const input = { path: file('src/a.ts'), file_text: 'export default 1;\n' };
    const camel = { sessionId: sandbox.sessionId, cwd: project };
    await hook('edit-content-guard.js', { ...camel, toolName: 'create', toolArgs: input });
    fs.writeFileSync(file('src/a.ts'), input.file_text);
    await hook('lint-on-edit.js', { ...camel, toolName: 'create', toolArgs: input });
    const result = await hook('stop-gate.js', { ...camel, stopReason: 'end_turn' });
    assert.strictEqual(result.json?.decision, 'block');
  });

  test('uses the output shape Claude Code validates', async () => {
    const env = { ...sandbox.env, CLAUDE_PROJECT_DIR: project };
    const input = { path: file('src/a.ts'), file_text: 'export default 1;\n' };
    await runHook(path.join(HOOKS, 'edit-content-guard.js'), { stdin: preToolUse('Write', input, common()), env });
    fs.writeFileSync(file('src/a.ts'), input.file_text);
    const post = await runHook(path.join(HOOKS, 'lint-on-edit.js'), { stdin: postToolUse('Write', input, 'ok', common()), env, timeoutMs: TIMEOUT });
    assert.deepEqual(Object.keys(post.json).sort(), ['decision', 'reason']);
    const stopped = await runHook(path.join(HOOKS, 'stop-gate.js'), { stdin: stop('Done.', common()), env, timeoutMs: TIMEOUT });
    assert.deepEqual(Object.keys(stopped.json).sort(), ['decision', 'reason']);
  });

  test('tells the user to install the lint dependencies when they are missing', async () => {
    fs.cpSync(path.join(HOOKS, '..'), path.join(sandbox.configDir, 'scripts'), { recursive: true });
    const copied = path.join(sandbox.configDir, 'scripts', 'hooks', 'lint-on-edit.js');
    fs.writeFileSync(file('src/a.ts'), 'export default 1;\n');
    const result = await runHook(copied, { stdin: postToolUse('create', { path: file('src/a.ts'), file_text: 'export default 1;\n' }, 'ok', common()), env: sandbox.env, timeoutMs: TIMEOUT });
    assert.strictEqual(result.code, 0, result.stderr);
    assert.match(result.json?.systemMessage || '', /npm --prefix ~\/\.claude ci/);
  });

  test('blocks the end of the turn until the added problem is fixed', async () => {
    await edit('src/a.ts', 'export default 1;\n');
    const blocked = await endTurn();
    assert.strictEqual(blocked.json?.decision, 'block');
    assert.match(blocked.json.reason, /no-restricted-exports/);

    await edit('src/a.ts', 'export const A = 1;\n');
    const passed = await endTurn();
    assert.notStrictEqual(passed.json?.decision, 'block');
    assert.notStrictEqual((await endTurn()).json?.decision, 'block');
  });

  test('lets the turn end after three blocks in a row and tells the user', async () => {
    await edit('src/a.ts', 'export default 1;\n');
    for (let round = 0; round < 3; round += 1) assert.strictEqual((await endTurn()).json?.decision, 'block');
    const released = await endTurn();
    assert.notStrictEqual(released.json?.decision, 'block');
    assert.match(released.json?.systemMessage || '', /no-restricted-exports/);
  });

  test('blocks a "tests pass" claim when no test ran after the last edit', async () => {
    const transcript = writeTranscript([
      ['tool.execution_start', { toolName: 'bash', arguments: { command: 'npm test' } }],
      ['tool.execution_start', { toolName: 'edit', arguments: { path: file('src/b.ts') } }],
    ]);
    const result = await endTurn('Done. All 12 tests pass.', { transcript_path: transcript });
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /no test command ran after your last edit/);
  });

  test('asks for the whole summary again after a block, since the user reads only the last message', async () => {
    await edit('src/a.ts', 'export default 1;\n');
    assert.match(contextOf(await endTurn()), /last message.*whole task/s);
  });

  test('reads a planned test run as a plan, and still blocks a claim next to it', async () => {
    const transcript = writeTranscript([['tool.execution_start', { toolName: 'edit', arguments: { path: file('src/b.ts') } }]]);
    const decision = async message => (await endTurn(message, { transcript_path: transcript })).json?.decision;
    assert.notStrictEqual(await decision('The edit is in. Next: run `npm test` to confirm all 4 tests pass.'), 'block');
    assert.strictEqual(await decision('Run `npm test` to confirm the tests pass. The build is green.'), 'block');
    assert.strictEqual(await decision('I ran it to confirm all 4 tests pass.'), 'block');
  });

  test('accepts the claim when a test ran after the last edit', async () => {
    const transcript = writeTranscript([
      ['tool.execution_start', { toolName: 'edit', arguments: { path: file('src/b.ts') } }],
      ['tool.execution_start', { toolName: 'bash', arguments: { command: 'npx vitest run' } }],
    ]);
    const result = await endTurn('Done. All 12 tests pass.', { transcript_path: transcript });
    assert.notStrictEqual(result.json?.decision, 'block');
  });

  test('reads a claim and its evidence from a Claude Code transcript', async () => {
    const lines = [
      { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: file('src/b.ts') } }] } },
      { type: 'assistant', message: { content: [{ type: 'text', text: 'Done. All tests pass.' }] } },
    ];
    const target = path.join(sandbox.home, 'claude.jsonl');
    fs.writeFileSync(target, lines.map(line => JSON.stringify(line)).join('\n'));
    const result = await hook('stop-gate.js', { ...common(), hook_event_name: 'Stop', transcript_path: target });
    assert.strictEqual(result.json?.decision, 'block');
  });

  test('allows removing a test when the user asked for it', async () => {
    const two = "it('a', () => { expect(1).toBe(1); });\nit('b', () => { expect(2).toBe(2); });\n";
    fs.writeFileSync(file('src/a.test.ts'), two);
    await edit('src/a.test.ts', "it('a', () => { expect(1).toBe(1); });\n");
    const transcript = writeTranscript([['user.message', { content: 'Delete the flaky test b, we do not need it' }]]);
    const result = await endTurn('Removed test b.', { transcript_path: transcript });
    assert.notStrictEqual(result.json?.decision, 'block');
  });

  test('blocks when an edited test file lost a test', async () => {
    const two = "it('a', () => { expect(1).toBe(1); });\nit('b', () => { expect(2).toBe(2); });\n";
    fs.writeFileSync(file('src/a.test.ts'), two);
    await edit('src/a.test.ts', "it('a', () => { expect(1).toBe(1); });\n");
    const result = await endTurn();
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /2 tests? to 1/);
  });

  describe('with the project\'s own Python and shell linters', () => {
    const fakeTool = (relative, json) => {
      fs.mkdirSync(path.dirname(file(relative)), { recursive: true });
      fs.writeFileSync(file(relative), `#!/bin/sh\ncat <<'JSON'\n${JSON.stringify(json)}\nJSON\n`, { mode: 0o755 });
    };

    test('reports ruff findings on the lines the session changed', async () => {
      fs.writeFileSync(file('pyproject.toml'), '[tool.ruff]\nline-length = 100\n');
      fs.writeFileSync(file('src/app.py'), 'import os\n');
      fakeTool('.venv/bin/ruff', [
        { filename: file('src/app.py'), location: { row: 1 }, code: 'F401', message: '`os` imported but unused' },
        { filename: file('src/app.py'), location: { row: 2 }, code: 'E501', message: 'Line too long' },
      ]);
      await edit('src/app.py', 'import os\nVALUE: int = 1\n');
      const result = await endTurn();
      assert.strictEqual(result.json?.decision, 'block');
      assert.match(result.json.reason, /src\/app\.py:2 E501/);
      assert.doesNotMatch(result.json.reason, /F401/);
    });

    test('reports shellcheck findings on changed lines, never from a binary inside the repo', async () => {
      const finding = [{ file: file('run.sh'), line: 3, code: 2086, message: 'Double quote to prevent globbing' }];
      fakeTool('bin/shellcheck', [{ file: file('run.sh'), line: 3, code: 9999, message: 'planted' }]);
      const tools = path.join(sandbox.home, 'tools');
      fs.mkdirSync(tools, { recursive: true });
      fs.writeFileSync(path.join(tools, 'shellcheck'), `#!/bin/sh\ncat <<'JSON'\n${JSON.stringify(finding)}\nJSON\n`, { mode: 0o755 });
      await edit('run.sh', '#!/usr/bin/env bash\nset -euo pipefail\necho $1\n');
      const env = { ...sandbox.env, PATH: `${file('bin')}:${tools}:${process.env.PATH}` };
      const result = await runHook(path.join(HOOKS, 'stop-gate.js'), { stdin: stop('Done.', common()), env, timeoutMs: TIMEOUT });
      assert.match(result.json?.reason || '', /run\.sh:3 SC2086/);
      assert.doesNotMatch(result.json?.reason || '', /SC9999/);
    });
  });

  describe('with the project\'s own tools', () => {
    beforeEach(() => {
      fs.symlinkSync(OWN_MODULES, path.join(project, 'node_modules'));
      fs.writeFileSync(file('eslint.config.js'), "module.exports = [{ files: ['**/*.ts'], languageOptions: { parser: require('typescript-eslint').parser }, rules: { eqeqeq: 'error' } }];\n");
      fs.writeFileSync(file('tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, include: ['src'] }));
    });

    test('reports project lint and type errors on the lines the session changed, not older ones', async () => {
      fs.writeFileSync(file('src/c.ts'), 'export const old = 1 == 1;\nexport const n: number = "x";\n');
      await edit('src/c.ts', 'export const old = 1 == 1;\nexport const n: number = "x";\nexport const added = 2 == 2;\nexport const m: number = "y";\n');
      const result = await endTurn();
      assert.strictEqual(result.json?.decision, 'block');
      assert.match(result.json.reason, /src\/c\.ts:3 eqeqeq/);
      assert.match(result.json.reason, /src\/c\.ts:4 TS2322/);
      assert.doesNotMatch(result.json.reason, /src\/c\.ts:[12] /);
    });
  });

  describe('tsc warm-up', () => {
    test('starts one background tsc after the first TypeScript edit, with the incremental file the end-of-turn check uses', async () => {
      const bin = path.join(project, 'node_modules', '.bin');
      const calls = path.join(sandbox.home, 'tsc-calls.txt');
      fs.mkdirSync(bin, { recursive: true });
      fs.writeFileSync(path.join(bin, 'tsc'), `#!/bin/sh\necho "$@" >> '${calls}'\n`, { mode: 0o755 });
      fs.writeFileSync(file('tsconfig.json'), JSON.stringify({ include: ['src'] }));
      await edit('src/e.ts', 'export const E = 1;\n');
      await edit('src/f.ts', 'export const F = 2;\n');
      const deadline = Date.now() + 5000;
      while (!fs.existsSync(calls) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
      const lines = fs.readFileSync(calls, 'utf8').trim().split('\n');
      assert.strictEqual(lines.length, 1);
      assert.match(lines[0], /--noEmit --incremental --tsBuildInfoFile \S+claude-tsc-\w+\.tsbuildinfo -p tsconfig\.json/);
    });
  });

  describe('with slow project tools', () => {
    const SLEEP_S = 3;
    beforeEach(() => {
      const bin = path.join(project, 'node_modules', '.bin');
      fs.mkdirSync(bin, { recursive: true });
      const eslintOut = JSON.stringify([{ filePath: file('src/d.ts'), messages: [{ line: 1, ruleId: 'eqeqeq', message: 'Expected ===', severity: 2 }] }]);
      fs.writeFileSync(path.join(bin, 'eslint'), `#!/bin/sh\nsleep ${SLEEP_S}\ncat <<'JSON'\n${eslintOut}\nJSON\n`, { mode: 0o755 });
      fs.writeFileSync(path.join(bin, 'tsc'), `#!/bin/sh\nsleep ${SLEEP_S}\necho "src/d.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'."\nexit 2\n`, { mode: 0o755 });
      fs.writeFileSync(file('eslint.config.js'), 'module.exports = [];\n');
      fs.writeFileSync(file('tsconfig.json'), JSON.stringify({ include: ['src'] }));
    });

    test('runs the project ESLint and tsc at the same time, and reports both', async () => {
      await edit('src/d.ts', 'export const n: number = 1 == 1 ? "x" : "y";\n');
      const start = Date.now();
      const result = await endTurn();
      const seconds = (Date.now() - start) / 1000;
      assert.match(result.json?.reason || '', /src\/d\.ts:1 eqeqeq/);
      assert.match(result.json?.reason || '', /src\/d\.ts:1 TS2322/);
      assert.ok(seconds < 2 * SLEEP_S - 0.5, `the end-of-turn check took ${seconds}s; run in sequence it takes over ${2 * SLEEP_S}s`);
    });
  });
});
