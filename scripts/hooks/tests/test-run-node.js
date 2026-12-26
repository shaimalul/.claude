/**
 * HK-RN: run-node.sh - a guard that crashes or is missing denies the tool call.
 * Exit 2 is the only deny every host honours; a host may treat exit 1 as a
 * warning and run the tool anyway, so the wrapper maps a guard's failure to 2.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const WRAPPER = path.join(__dirname, '..', 'run-node.sh');

describe('HK-RN run-node.sh', () => {
  let dir;
  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-node-'));
    fs.writeFileSync(path.join(dir, 'config-edit-guard.js'), 'throw new Error("broken guard");\n');
    fs.writeFileSync(path.join(dir, 'session-end.js'), 'process.exit(1);\n');
    fs.writeFileSync(path.join(dir, 'git-guardrails.js'), 'process.stdout.write("{}"); process.exit(0);\n');
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const run = script => spawnSync('sh', [WRAPPER, path.join(dir, script)], { input: '{}', encoding: 'utf8' });

  test('HK-RN-01 a guard that throws exits 2', () => {
    assert.strictEqual(run('config-edit-guard.js').status, 2);
  });

  test('HK-RN-02 a guard script that is missing exits 2', () => {
    fs.rmSync(path.join(dir, 'missing'), { force: true });
    const result = spawnSync('sh', [WRAPPER, path.join(dir, 'missing', 'git-guardrails.js')], { input: '{}', encoding: 'utf8' });
    assert.strictEqual(result.status, 2);
  });

  test('HK-RN-03 a guard that succeeds keeps its exit 0 and stdout', () => {
    const result = run('git-guardrails.js');
    assert.strictEqual(result.status, 0);
    assert.strictEqual(result.stdout, '{}');
  });

  test('HK-RN-04 any other hook keeps its own exit code', () => {
    assert.strictEqual(run('session-end.js').status, 1);
  });
});
