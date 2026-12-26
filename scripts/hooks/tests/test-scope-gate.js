/**
 * HK-SC: the scope checks of stop-gate.js and lint-on-edit.js.
 * Contract: at the end of a turn, a dependency, package.json script, or tooling
 * file the session changed must be named by the user or in the agent's final
 * message; a plan (`## Task Plan:` in the final message or in ai_plans/) must
 * have a Verification section that runs the lint CLI.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse, postToolUse, stop } = require('../../lib/hook-payload');

const HOOKS = path.join(__dirname, '..');
const TIMEOUT = 60000;
const MANIFEST = { name: 'app', scripts: { test: 'vitest run' }, dependencies: { react: '18.3.1' }, devDependencies: { vitest: '3.2.7' } };
const LINT_LINE = 'node ~/.claude/scripts/lint/cli.js --changed=<start point>';

describe('HK-SC scope checks', () => {
  let sandbox;
  let project;

  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
    project = path.join(sandbox.home, 'app');
    fs.mkdirSync(path.join(project, 'src'), { recursive: true });
    fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify(MANIFEST, null, 2));
  });
  afterEach(() => sandbox.cleanup());

  const file = name => path.join(project, name);
  const common = extra => ({ cwd: project, session_id: sandbox.sessionId, ...extra });
  const hook = (name, stdin) => runHook(path.join(HOOKS, name), { stdin, env: sandbox.env, timeoutMs: TIMEOUT });
  const userSaid = text => {
    const target = path.join(sandbox.home, 'events.jsonl');
    fs.writeFileSync(target, JSON.stringify({ type: 'user.message', data: { content: text } }));
    return target;
  };
  const endTurn = (message, said = 'Build SHOP-412.') => hook('stop-gate.js', stop(message, common({ transcript_path: userSaid(said) })));

  /** Run a package manager command the way an agent does: the guard first, then the command changes package.json */
  async function runPackageCommand(command, change, cwd = project) {
    const guard = await hook('edit-content-guard.js', preToolUse('bash', { command }, common({ cwd })));
    assert.strictEqual(guard.code, 0, guard.stderr);
    const manifest = JSON.parse(fs.readFileSync(file('package.json'), 'utf8'));
    fs.writeFileSync(file('package.json'), JSON.stringify(change(manifest), null, 2));
  }

  async function edit(name, text) {
    const input = { path: file(name), file_text: text };
    await hook('edit-content-guard.js', preToolUse('create', input, common()));
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    fs.writeFileSync(file(name), text);
    return hook('lint-on-edit.js', postToolUse('create', input, 'ok', common()));
  }

  const addDependency = (name, version) => manifest => ({ ...manifest, dependencies: { ...manifest.dependencies, [name]: version } });

  test('HK-SC-01 blocks a dependency the user did not ask for, even after a cd', async () => {
    await runPackageCommand('cd app && npm install http-status-codes', addDependency('http-status-codes', '2.3.0'), sandbox.home);
    const result = await endTurn('Done.');
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /http-status-codes/);
  });

  test('HK-SC-01b leaves a throwaway project in the temp folder alone', async () => {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'scratch-'));
    const input = { path: path.join(scratch, 'package.json'), file_text: '{"dependencies":{"playwright-core":"1.66.1"}}' };
    fs.writeFileSync(input.path, input.file_text);
    await hook('edit-content-guard.js', preToolUse('bash', { command: `cd ${scratch} && npm install playwright-core` }, common()));
    fs.writeFileSync(input.path, '{"dependencies":{"playwright-core":"1.67.0"}}');
    const result = await endTurn('Done.');
    fs.rmSync(scratch, { recursive: true, force: true });
    assert.notStrictEqual(result.json?.decision, 'block', result.json?.reason);
  });

  test('HK-SC-02 allows a dependency the user named, and one the final message names', async () => {
    await runPackageCommand('npm install dayjs', addDependency('dayjs', '1.11.23'));
    assert.notStrictEqual((await endTurn('Done.', 'Use dayjs for the date math')).json?.decision, 'block');
    await runPackageCommand('npm install zod', addDependency('zod', '4.0.0'));
    assert.notStrictEqual((await endTurn('Done. I added zod to parse the response; say if you want it removed.', 'Use dayjs for the date math')).json?.decision, 'block');
  });

  test('HK-SC-03 blocks an upgrade of an existing dependency the user did not ask for', async () => {
    await runPackageCommand('npm install -D vitest@4.1.12', manifest => ({ ...manifest, devDependencies: { vitest: '4.1.12' } }));
    const result = await endTurn('Done.');
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /vitest 3\.2\.7 → 4\.1\.12/);
    assert.strictEqual((await endTurn('Done. All Vitest tests pass.')).json?.decision, 'block');
    assert.notStrictEqual((await endTurn('Done. I upgraded vitest to 4.1.12 for a security fix; say if you want it reverted.')).json?.decision, 'block');
  });

  test('HK-SC-04 blocks a package.json script and a tooling file the user did not ask for', async () => {
    await runPackageCommand('npm pkg set scripts.test:coverage="vitest run --coverage"', manifest => ({ ...manifest, scripts: { ...manifest.scripts, 'test:coverage': 'vitest run --coverage' } }));
    fs.writeFileSync(file('vitest.config.ts'), "export const config = { test: {} };\n");
    await edit('vitest.config.ts', "export const config = { test: { coverage: {} } };\n");
    const result = await endTurn('Done.');
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /test:coverage/);
    assert.match(result.json.reason, /vitest\.config\.ts/);
  });

  test('HK-SC-05 blocks a plan in the final message that has no lint step in its Verification', async () => {
    const plan = '## Task Plan: Discount\n\n### Overview\n\nShow it.\n\n### Verification\n\n```bash\nnpm test\n```\n';
    const result = await endTurn(plan);
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /Verification/);
    const fixed = plan.replace('npm test\n', `npm test\n${LINT_LINE}\n`);
    assert.notStrictEqual((await endTurn(fixed)).json?.decision, 'block');
  });

  test('HK-SC-05b checks the latest plan the turn showed, even when the final message only says where it was saved', async () => {
    const plan = '## Task Plan: Discount\n\n### Verification\n\n- Run `npm test`.\n';
    const target = path.join(sandbox.home, 'turn.jsonl');
    const events = [['user.message', 'Plan SHOP-412'], ['assistant.message', plan], ['assistant.message', 'Saved the plan to ai_plans/shop-412/plan.md.']];
    fs.writeFileSync(target, events.map(([type, content]) => JSON.stringify({ type, data: { content } })).join('\n'));
    const result = await hook('stop-gate.js', stop('Saved the plan to ai_plans/shop-412/plan.md.', common({ transcript_path: target })));
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /lint layer/);
  });

  test('HK-SC-06 reports a plan file with no Verification section right after it is written, and at the end of the turn', async () => {
    const written = await edit('ai_plans/shop-412.md', '## Task Plan: Discount\n\n### Overview\n\nShow it.\n');
    assert.match(written.json?.reason || '', /ai_plans\/shop-412\.md.*Verification/s);
    assert.strictEqual((await endTurn('Plan written.')).json?.decision, 'block');
  });

  const transcriptOf = events => {
    const target = path.join(sandbox.home, 'long.jsonl');
    fs.writeFileSync(target, events.map(event => JSON.stringify(event)).join('\n'));
    return target;
  };

  test('HK-SC-07 reads the request from the start of a long session, beyond the transcript tail', async () => {
    await runPackageCommand('npm install dayjs', addDependency('dayjs', '1.11.23'));
    const filler = { type: 'assistant.message', data: { content: 'x'.repeat(100000) } };
    const target = transcriptOf([{ type: 'user.message', data: { content: 'Use dayjs for the date math' } }, ...Array(60).fill(filler)]);
    const result = await hook('stop-gate.js', stop('Done.', common({ transcript_path: target })));
    assert.notStrictEqual(result.json?.decision, 'block');
  });

  test('HK-SC-08 does not count a subagent prompt as the user asking', async () => {
    await runPackageCommand('npm install http-status-codes', addDependency('http-status-codes', '2.3.0'));
    const target = transcriptOf([
      { type: 'user.message', data: { content: 'Build SHOP-412' } },
      { type: 'user.message', agentId: 'sub-1', data: { content: 'Implement it with http-status-codes', source: 'agent-main' } },
    ]);
    const result = await hook('stop-gate.js', stop('Done.', common({ transcript_path: target })));
    assert.strictEqual(result.json?.decision, 'block');
  });

  test('HK-SC-09 does not count its own earlier block message as the user asking', async () => {
    await runPackageCommand('npm install http-status-codes', addDependency('http-status-codes', '2.3.0'));
    const first = await endTurn('Done.');
    const target = transcriptOf([
      { type: 'user.message', data: { content: 'Build SHOP-412' } },
      { type: 'user.message', data: { content: first.json.reason, delivery: 'queued' } },
    ]);
    const result = await hook('stop-gate.js', stop('Done.', common({ transcript_path: target })));
    assert.strictEqual(result.json?.decision, 'block');
  });

  test('HK-SC-10 counts a change named in an earlier reply of the session, so the gate does not loop on it', async () => {
    await runPackageCommand('npm install zod', addDependency('zod', '4.0.0'));
    const target = transcriptOf([
      { type: 'user.message', data: { content: 'Build SHOP-412' } },
      { type: 'assistant.message', data: { content: 'Kept zod 4.0.0 to parse the response; say if you want it removed.' } },
      { type: 'user.message', data: { content: 'ok, continue with the docs' } },
    ]);
    const result = await hook('stop-gate.js', stop('Docs updated.', common({ transcript_path: target })));
    assert.notStrictEqual(result.json?.decision, 'block');
  });

  const LOGIC = 'export const total = (items: number[]) => {\n  let sum = 0;\n  for (const item of items) sum += item;\n  if (sum < 0) return 0;\n  return sum;\n};\n';

  test('HK-SC-11 blocks new logic with no test change in the session', async () => {
    await edit('src/total.ts', LOGIC);
    const result = await endTurn('Done.');
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /src\/total\.ts/);
    assert.match(result.json.reason, /test/i);
    assert.strictEqual((await endTurn('Done. The build ran without test failures and there were no test errors.')).json?.decision, 'block');
  });

  test('HK-SC-12 accepts new logic when a test changed, or the reply says why no test is needed', async () => {
    await edit('src/total.ts', LOGIC);
    await edit('src/total.test.ts', "it('sums', () => { expect(total([1, 2])).toBe(3); });\n");
    assert.notStrictEqual((await endTurn('Done.')).json?.decision, 'block');
  });

  test('HK-SC-13 accepts a small edit and a stated reason', async () => {
    fs.writeFileSync(file('src/label.ts'), "export const LABEL = 'Save';\n");
    await edit('src/label.ts', "export const LABEL = 'Save changes';\n");
    assert.notStrictEqual((await endTurn('Done.')).json?.decision, 'block');
    await edit('src/total.ts', LOGIC);
    assert.notStrictEqual((await endTurn('Done. No test needed: this only moves existing code, which the cart tests cover.')).json?.decision, 'block');
  });

  test('HK-SC-13b asks for no test for a throwaway script outside any project', async () => {
    await edit('../scratch/total.ts', LOGIC);
    assert.notStrictEqual((await endTurn('Done.')).json?.decision, 'block');
  });

  test('HK-SC-14 counts a tooling file as asked for when the user names its kind', async () => {
    const scopeReason = async () => (await endTurn('Done.', 'Add a GitHub workflow that builds the image on push to main')).json?.reason ?? '';
    await edit('.github/workflows/orders-api-production.yml', 'name: build\non: push\n');
    assert.doesNotMatch(await scopeReason(), /nobody asked for/);
    await edit('vitest.config.ts', 'export const config = { test: {} };\n');
    assert.match(await scopeReason(), /nobody asked for:\n- \S*vitest\.config\.ts/);
  });
});
