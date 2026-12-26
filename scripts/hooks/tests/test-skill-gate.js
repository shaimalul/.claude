/**
 * HK-SG: skill-gate.js - stops the first write of each kind of file until the
 * skill that owns it is loaded. Contract: exit 2 naming the skills, once per
 * skill, session, and agent; exit 0 otherwise, also on a payload it cannot read.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'skill-gate.js');
const COMPONENT = 'export const Cart = () => <p>Empty</p>;\n';

describe('HK-SG skill-gate', () => {
  let sandbox;
  let project;

  beforeEach(() => {
    sandbox = createSandbox({ link: ['skills', 'agents'] });
    project = path.join(sandbox.home, 'app');
    fs.mkdirSync(project, { recursive: true });
    fs.writeFileSync(path.join(project, 'package.json'), '{"name":"app"}');
  });
  afterEach(() => sandbox.cleanup());

  const send = payload => runHook(HOOK, { stdin: payload, env: sandbox.env });
  const run = (tool, input, extra = {}) => send(preToolUse(tool, input, { cwd: project, session_id: sandbox.sessionId, ...extra }));
  const write = (name, content, extra) => run('Write', { file_path: path.join(project, name), content }, extra);

  function transcript(...parts) {
    const file = path.join(sandbox.home, 'transcript.jsonl');
    fs.writeFileSync(file, parts.map(part => JSON.stringify({ type: 'assistant', message: { content: [part] } })).join('\n'));
    return { transcript_path: file };
  }
  const skillCall = skill => ({ type: 'tool_use', name: 'Skill', input: { skill } });

  test('stops the first component write and names the skills to load', async () => {
    const result = await write('src/Cart.tsx', COMPONENT);
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /react-component/);
    assert.match(result.stderr, /tdd/);
  });

  test('lets the same write through the second time, so it never loops', async () => {
    await write('src/Cart.tsx', COMPONENT);
    assert.strictEqual((await write('src/Cart.tsx', COMPONENT)).code, 0);
  });

  test('allows the write when every skill is already loaded', async () => {
    const loaded = transcript(skillCall('react-component'), skillCall('tdd'));
    assert.strictEqual((await write('src/Cart.tsx', COMPONENT, loaded)).code, 0);
  });

  test('names only the skill that is missing', async () => {
    const result = await write('src/Cart.tsx', COMPONENT, transcript(skillCall('tdd')));
    assert.strictEqual(result.code, 2);
    assert.doesNotMatch(result.stderr, /`tdd`/);
  });

  test('counts a SKILL.md the agent read as loaded', async () => {
    const read = skill => ({ type: 'tool_use', name: 'Read', input: { file_path: `/home/me/.claude/skills/${skill}/SKILL.md` } });
    assert.strictEqual((await write('src/Cart.tsx', COMPONENT, transcript(read('react-component'), read('tdd')))).code, 0);
  });

  test('sees a file written from the shell', async () => {
    const result = await run('Bash', { command: "cat > infra/main.tf <<'EOF'\nresource \"aws_s3_bucket\" \"a\" {}\nEOF" });
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /terraform-patterns/);
  });

  test('asks for the dialog skill when the component holds a dialog', async () => {
    const loaded = transcript(skillCall('react-component'), skillCall('tdd'));
    const result = await write('src/Confirm.tsx', 'export const Confirm = () => <dialog aria-label="Cancel order" />;', loaded);
    assert.match(result.stderr, /interaction-design/);
  });

  test('a subagent has the skills its agent file preloads', async () => {
    const asBackend = { agent_id: 'a1', agent_type: 'backend-agent' };
    assert.strictEqual((await write('src/orders.service.ts', 'export const total = 1;\n', asBackend)).code, 0);
  });

  test('a subagent without the skill is stopped even after the main agent was', async () => {
    await write('src/Cart.tsx', COMPONENT);
    assert.strictEqual((await write('src/Cart.tsx', COMPONENT, { agent_id: 'a2', agent_type: 'general-purpose' })).code, 2);
  });

  test('leaves a read, a plain text file, and a script outside any project alone', async () => {
    assert.strictEqual((await run('Read', { file_path: path.join(project, 'src/Cart.tsx') })).code, 0);
    assert.strictEqual((await run('Bash', { command: 'cat src/Cart.tsx' })).code, 0);
    assert.strictEqual((await write('notes.txt', 'hello')).code, 0);
    assert.strictEqual((await write('../scratch.js', 'const a = 1;\n')).code, 0);
  });

  test('leaves a throwaway project in the temp folder alone', async () => {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'scratch-'));
    fs.writeFileSync(path.join(scratch, 'package.json'), '{}');
    const result = await run('Write', { file_path: path.join(scratch, 'bench.ts'), content: 'const a = 1;\n' });
    fs.rmSync(scratch, { recursive: true, force: true });
    assert.strictEqual(result.code, 0, result.stderr);
  });

  test('leaves a path built from a shell variable alone, since it cannot tell where it points', async () => {
    const result = await run('Bash', { command: "OUT=/elsewhere\ncat > $OUT/probe.mjs <<'EOF'\nconst a = 1;\nEOF" });
    assert.strictEqual(result.code, 0, result.stderr);
  });

  test('never blocks without a session to remember, or on a payload it cannot read', async () => {
    assert.strictEqual((await write('src/Cart.tsx', COMPONENT, { session_id: '' })).code, 0);
    assert.strictEqual((await send({})).code, 0);
  });

  test('skips a skill that is not installed', async () => {
    fs.unlinkSync(sandbox.path('skills'));
    assert.strictEqual((await write('src/Cart.tsx', COMPONENT)).code, 0);
  });
});
