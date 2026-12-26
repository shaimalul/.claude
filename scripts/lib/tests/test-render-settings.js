/**
 * Tests for scripts/lib/render-settings.js - settings.template.json to settings.json.
 *
 * Run: node --test scripts/lib/tests/test-render-settings.js
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const { renderSettings } = require(path.join(__dirname, '..', 'render-settings.js'));

const TEMPLATE = {
  extra: 1,
  hooks: {
    Stop: [{ type: 'command', command: '__HOME__/.claude/scripts/hooks/run-node.sh __HOME__/.claude/scripts/hooks/stop.js' }],
  },
};

describe('renderSettings', () => {
  let home;
  let configDir;
  const outputPath = () => path.join(configDir, 'settings.json');
  const readOutput = () => JSON.parse(fs.readFileSync(outputPath(), 'utf8'));
  const writeOutput = value => {
    fs.mkdirSync(path.dirname(outputPath()), { recursive: true });
    fs.writeFileSync(outputPath(), typeof value === 'string' ? value : JSON.stringify(value));
  };

  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'render-home-'));
    configDir = path.join(home, '.claude');
    fs.mkdirSync(path.join(configDir, 'scripts', 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(configDir, 'scripts', 'hooks', 'stop.js'), '');
    fs.writeFileSync(path.join(configDir, 'settings.template.json'), JSON.stringify(TEMPLATE));
  });

  it('generates settings.json with __HOME__ resolved when none exists', () => {
    const { status } = renderSettings(configDir, home);
    assert.equal(status, 'generated');
    assert.equal(
      readOutput().hooks.Stop[0].command,
      `${home}/.claude/scripts/hooks/run-node.sh ${home}/.claude/scripts/hooks/stop.js`
    );
  });

  it('merges into an existing file, keeping the user values and hooks', () => {
    writeOutput({ extra: 2, userOnly: true, hooks: { Stop: [{ type: 'command', command: 'echo mine' }] } });
    const { status } = renderSettings(configDir, home);
    assert.equal(status, 'merged');
    const output = readOutput();
    assert.equal(output.extra, 2);
    assert.equal(output.userOnly, true);
    assert.deepEqual(output.hooks.Stop.map(hook => hook.command).sort(), [
      `${home}/.claude/scripts/hooks/run-node.sh ${home}/.claude/scripts/hooks/stop.js`,
      'echo mine',
    ].sort());
  });

  it('does not duplicate a template hook already present', () => {
    renderSettings(configDir, home);
    renderSettings(configDir, home);
    assert.equal(readOutput().hooks.Stop.length, 1);
  });

  it('regenerates from the template when the output is corrupt', () => {
    writeOutput('{not json');
    const { status } = renderSettings(configDir, home);
    assert.equal(status, 'regenerated');
    assert.equal(readOutput().extra, 1);
  });

  it('refuses, and leaves the output untouched, when the template is unreadable', () => {
    fs.writeFileSync(path.join(configDir, 'settings.template.json'), '{broken');
    writeOutput('{"extra": 7}');
    const { status, message } = renderSettings(configDir, home);
    assert.equal(status, 'error');
    assert.match(message, /settings\.template\.json/);
    assert.equal(readOutput().extra, 7);
  });

  it('ends the written file with a newline', () => {
    renderSettings(configDir, home);
    assert.ok(fs.readFileSync(outputPath(), 'utf8').endsWith('\n'));
  });

  it('does not re-add a template key the user deleted after it was offered', () => {
    renderSettings(configDir, home);
    const output = readOutput();
    delete output.extra;
    writeOutput(output);
    renderSettings(configDir, home);
    assert.equal('extra' in readOutput(), false);
  });

  it('still adds a key the template gains later', () => {
    renderSettings(configDir, home);
    fs.writeFileSync(path.join(configDir, 'settings.template.json'), JSON.stringify({ ...TEMPLATE, newKey: 1 }));
    renderSettings(configDir, home);
    assert.equal(readOutput().newKey, 1);
  });

  it('treats an existing install without a record as already offered every current key', () => {
    writeOutput({ hooks: {} });
    renderSettings(configDir, home);
    assert.equal('extra' in readOutput(), false);
  });
});
