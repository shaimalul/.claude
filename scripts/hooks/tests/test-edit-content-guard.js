/**
 * HK-EC: edit-content-guard.js - denies an edit whose content breaks a
 * dependency or secrets rule, and records the file as it was before the edit.
 * Contract: exit 2 with a reason on a violation; exit 0 and no decision otherwise.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'edit-content-guard.js');
const PACKAGE = JSON.stringify({ name: 'app', scripts: { test: 'vitest' }, dependencies: { react: '^18.0.0' } }, null, 2);
const FAKE_GITHUB_TOKEN = `ghp_${'a1B2c3D4e5'.repeat(3)}abcdef`;

describe('HK-EC edit-content-guard', () => {
  let sandbox;
  let project;

  beforeEach(() => {
    sandbox = createSandbox({ link: [] });
    project = path.join(sandbox.home, 'app');
    fs.mkdirSync(project, { recursive: true });
    fs.writeFileSync(path.join(project, 'package.json'), PACKAGE);
  });
  afterEach(() => sandbox.cleanup());

  const run = (tool, input, extra = {}) =>
    runHook(HOOK, { stdin: preToolUse(tool, input, { cwd: project, session_id: sandbox.sessionId, ...extra }), env: { ...sandbox.env, GITHUB_TOKEN: '' } });
  const file = name => path.join(project, name);

  test('denies a hand edit to a lockfile', async () => {
    const result = await run('edit', { path: file('package-lock.json'), old_str: '"a"', new_str: '"b"' });
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /package manager/);
  });

  test('denies a shell command that rewrites a lockfile', async () => {
    const result = await run('bash', { command: "sed -i '' 's/1.0.0/1.0.1/' yarn.lock" });
    assert.strictEqual(result.code, 2);
  });

  test('denies an edit that changes a dependency field of package.json', async () => {
    const result = await run('edit', { path: file('package.json'), old_str: '"react": "^18.0.0"', new_str: '"react": "^19.0.0"' });
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /npm install/);
  });

  test('allows an edit to package.json scripts', async () => {
    const result = await run('edit', { path: file('package.json'), old_str: '"test": "vitest"', new_str: '"test": "vitest run"' });
    assert.strictEqual(result.code, 0);
  });

  test('denies a secret in new file content', async () => {
    const result = await run('create', { path: file('src/client.ts'), file_text: `const token = "${FAKE_GITHUB_TOKEN}";\n` });
    assert.strictEqual(result.code, 2);
    assert.match(result.stderr, /environment/);
  });

  test('allows a placeholder that only looks like a key', async () => {
    const result = await run('create', { path: file('README.md'), file_text: 'const apiKey = "sk-proj-xxxxx";\n' });
    assert.strictEqual(result.code, 0);
  });

  test('denies a literal token written into .npmrc', async () => {
    const result = await run('create', { path: file('.npmrc'), file_text: '//npm.pkg.github.com/:_authToken=abc123def456\n' });
    assert.strictEqual(result.code, 2);
  });

  test('allows an .npmrc that reads the token from the environment', async () => {
    const result = await run('create', { path: file('.npmrc'), file_text: '//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}\n' });
    assert.strictEqual(result.code, 0);
  });

  test('denies an npm command that reaches the private registry scope without the token', async () => {
    fs.writeFileSync(file('.npmrc'), '@acme:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}\n');
    fs.writeFileSync(file('package.json'), JSON.stringify({ name: 'app', dependencies: { '@acme/ui': '^1.0.0' } }));
    const denied = await run('bash', { command: 'npm install' });
    assert.strictEqual(denied.code, 2);
    assert.match(denied.stderr, /gh auth token/);
    assert.strictEqual((await run('bash', { command: 'npm view @acme/ui version' })).code, 2);
    const allowed = await run('bash', { command: 'GITHUB_TOKEN="$(gh auth token)" npm install' });
    assert.strictEqual(allowed.code, 0);
    const mention = await run('bash', { command: 'grep -nE "npm ci|npm install" README.md' });
    assert.strictEqual(mention.code, 0, 'a command that only mentions npm does not run it');
  });

  test('allows npm commands that never reach the private scope', async () => {
    fs.writeFileSync(file('.npmrc'), '@acme:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}\n');
    assert.strictEqual((await run('bash', { command: 'npm view eslint version' })).code, 0);
    assert.strictEqual((await run('bash', { command: 'npm install' })).code, 0, 'no dependency in the private scope');
  });

  test('denies a secret or a lockfile write in a command too long to parse', async () => {
    const padding = `# ${'x'.repeat(21000)}\n`;
    const secret = await run('bash', { command: `${padding}cat > src/a.ts <<'EOF'\nconst t = "${FAKE_GITHUB_TOKEN}";\nEOF` });
    assert.strictEqual(secret.code, 2);
    const lockfile = await run('bash', { command: `${padding}echo '{}' > package-lock.json` });
    assert.strictEqual(lockfile.code, 2);
    const harmless = await run('bash', { command: `${padding}ls` });
    assert.strictEqual(harmless.code, 0);
  });

  test('allows the edit when the session state cannot be written', async () => {
    fs.writeFileSync(path.join(sandbox.configDir, 'sessions'), 'not a folder');
    const result = await run('create', { path: file('src/a.ts'), file_text: 'export const a = 1;\n' });
    assert.strictEqual(result.code, 0, result.stderr);
  });

  test('denies a token written into npm config from a command', async () => {
    for (const command of [
      'npm config set //npm.pkg.github.com/:_authToken $(gh auth token)',
      'echo "//npm.pkg.github.com/:_authToken=$(gh auth token)" >> .npmrc',
    ]) {
      const result = await run('bash', { command });
      assert.strictEqual(result.code, 2, command);
    }
  });

  test('denies a shell edit of package.json that is not a package manager command', async () => {
    for (const command of ["sed -i '' 's/18.0.0/19.0.0/' package.json", 'jq ".x = 1" package.json > p.tmp && mv p.tmp package.json; npm -v']) {
      const result = await run('bash', { command });
      assert.strictEqual(result.code, 2, command);
    }
    assert.strictEqual((await run('bash', { command: 'npm pkg set scripts.lint=eslint' })).code, 0);
  });

  test('allows a package manager command in a subshell or a group, and still denies another writer there', async () => {
    for (const command of ['(npm install express) > install.log 2>&1 &', '{ npm install -D vitest; }']) {
      const result = await run('bash', { command });
      assert.strictEqual(result.code, 0, `${command}: ${result.stderr}`);
    }
    assert.strictEqual((await run('bash', { command: '(echo "{}" > package.json)' })).code, 2);
  });

  test('denies a patch that changes a dependency version in package.json', async () => {
    const patch = '*** Begin Patch\n*** Update File: package.json\n@@\n-    "react": "^18.0.0"\n+    "react": "^19.0.0"\n*** End Patch';
    const result = await run('apply_patch', { input: patch });
    assert.strictEqual(result.code, 2);
  });

  test('a hostile .npmrc or package.json neither hangs nor crashes the guard', async () => {
    const npmrc = '@acme:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}\n';
    fs.mkdirSync(file('.npmrc'));
    assert.strictEqual((await run('bash', { command: 'ls' })).code, 0, 'a folder named .npmrc');
    fs.rmdirSync(file('.npmrc'));
    fs.writeFileSync(file('.npmrc'), `${'\n'.repeat(200000)}${npmrc}`);
    const started = Date.now();
    assert.strictEqual((await run('bash', { command: 'ls' })).code, 0);
    assert.ok(Date.now() - started < 3000, 'a huge .npmrc is not parsed for a command that runs no npm');
    fs.writeFileSync(file('.npmrc'), npmrc);
    fs.writeFileSync(file('package.json'), 'null');
    assert.strictEqual((await run('bash', { command: 'npm install' })).code, 0, 'an unreadable manifest has no private dependency');
  });

  test('reads the camelCase payload shape', async () => {
    const stdin = { sessionId: sandbox.sessionId, cwd: project, toolName: 'edit', toolArgs: { path: file('yarn.lock'), old_str: 'a', new_str: 'b' } };
    const result = await runHook(HOOK, { stdin, env: sandbox.env });
    assert.strictEqual(result.code, 2);
  });

  test('denies a payload with no tool name', async () => {
    const result = await runHook(HOOK, { stdin: { cwd: project }, env: sandbox.env });
    assert.strictEqual(result.code, 2);
  });
});
