/**
 * HK-LG: stop-gate.js holds the end of the turn while a visual loop's ledger
 * (cook/ROUNDS.md, written this session) says another round is due, or says
 * ship while a stop condition is still no. It also asks every score in the
 * final message to say whether it was measured or eyeballed.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse, postToolUse, stop } = require('../../lib/hook-payload');

const HOOKS = path.join(__dirname, '..');
const TIMEOUT = 60000;

const entry = (round, verdict, conditions = 'bar [no] | floor [no] | stills approved [no] | final checked [no]') =>
  `## Round ${String(round).padStart(2, '0')}\n\nFocus: color in S03\n\nStop check: ${conditions} -> ${verdict}\n`;

describe('HK-LG loop gate', () => {
  let sandbox;
  let project;

  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
    project = path.join(sandbox.home, 'app');
    fs.mkdirSync(path.join(project, 'cook'), { recursive: true });
    fs.writeFileSync(path.join(project, 'package.json'), '{ "name": "app" }');
  });
  afterEach(() => sandbox.cleanup());

  const ledger = dir => path.join(dir, 'cook', 'ROUNDS.md');
  const common = extra => ({ cwd: project, session_id: sandbox.sessionId, ...extra });
  const hook = (name, stdin) => runHook(path.join(HOOKS, name), { stdin, env: sandbox.env, timeoutMs: TIMEOUT });
  const endTurn = (message = 'Round logged.') => hook('stop-gate.js', stop(message, common()));

  async function writeLedger(...rounds) {
    const input = { path: ledger(project), file_text: `# Cook ledger: app\n\n${rounds.join('\n')}` };
    await hook('edit-content-guard.js', preToolUse('create', input, common()));
    fs.writeFileSync(input.path, input.file_text);
    await hook('lint-on-edit.js', postToolUse('create', input, 'ok', common()));
  }

  test('blocks the end of the turn while the ledger says the next round is due', async () => {
    await writeLedger(entry(1, 'next round'));
    const result = await endTurn();
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /next round is due/);
    assert.match(result.json.reason, /round 2/);
  });

  test('lets the turn end when the ledger says ship and every condition is met', async () => {
    await writeLedger(entry(4, 'ship', 'bar [yes] | floor [yes] | stills approved [yes] | final checked [yes]'));
    assert.notStrictEqual((await endTurn()).json?.decision, 'block');
  });

  test('lets the turn end at the cap, with conditions still open', async () => {
    await writeLedger(entry(3, 'stop at cap'));
    assert.notStrictEqual((await endTurn()).json?.decision, 'block');
  });

  test('blocks a ship verdict while a stop condition is still no, and names it', async () => {
    await writeLedger(entry(4, 'ship', 'bar [yes] | floor [yes] | stills approved [no] | final checked [yes]'));
    const result = await endTurn();
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /stills approved/);
  });

  test('ignores a ledger this session never wrote', async () => {
    fs.writeFileSync(ledger(project), `# Cook ledger: app\n\n${entry(2, 'next round')}`);
    assert.notStrictEqual((await endTurn()).json?.decision, 'block');
  });

  test('a new round is progress: only rounds that stall count toward the three-block release', async () => {
    const rounds = [];
    for (let round = 1; round <= 5; round += 1) {
      rounds.push(entry(round, 'next round'));
      await writeLedger(...rounds);
      assert.strictEqual((await endTurn()).json?.decision, 'block', `round ${round}`);
    }
    for (let stalled = 0; stalled < 3; stalled += 1) assert.strictEqual((await endTurn()).json?.decision, 'block');
    const released = await endTurn();
    assert.notStrictEqual(released.json?.decision, 'block');
    assert.match(released.json?.systemMessage || '', /next round is due/);
  });

  test('blocks a score in the final message that does not say where it came from', async () => {
    const result = await endTurn('Round 3 done. Critic median score: color 84%, light 88%.');
    assert.strictEqual(result.json?.decision, 'block');
    assert.match(result.json.reason, /measured.*eyeballed/);
  });

  test('accepts a labeled score, and a line with no score word', async () => {
    assert.notStrictEqual((await endTurn('Critic median score, eyeballed: color 84%. Pixel match 97.2% (measured).')).json?.decision, 'block');
    assert.notStrictEqual((await endTurn('Coverage is at 85% and 12/12 tests ran.')).json?.decision, 'block');
  });
});
