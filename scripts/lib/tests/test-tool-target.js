/**
 * LB-TT: tool-target.js - reads the command and file paths out of a
 * PreToolUse payload regardless of which host produced it.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');

const { commandOf, filePathsOf, toolNameOf, isMutatingPayload } = require('../tool-target');

const snakeEdit = filePath => ({ tool_name: 'Edit', tool_input: { file_path: filePath } });
const camelEdit = filePath => ({ tool_name: 'create_file', tool_input: { filePath } });

describe('LB-TT tool-target', () => {
  test('LB-TT-01 reads a shell command from the shared envelope', () => {
    assert.strictEqual(commandOf({ tool_input: { command: 'git push' } }), 'git push');
  });

  test('LB-TT-02 reads a shell command from the toolArgs alias', () => {
    assert.strictEqual(commandOf({ toolArgs: { command: 'git push' } }), 'git push');
  });

  test('LB-TT-03 returns no command when the tool runs none', () => {
    assert.strictEqual(commandOf(snakeEdit('/tmp/a.md')), '');
    assert.strictEqual(commandOf({}), '');
    assert.strictEqual(commandOf(undefined), '');
  });

  test('LB-TT-04 reads the snake_case path', () => {
    assert.deepStrictEqual(filePathsOf(snakeEdit('/tmp/a.md')), ['/tmp/a.md']);
  });

  test('LB-TT-05 reads the camelCase path', () => {
    assert.deepStrictEqual(filePathsOf(camelEdit('/tmp/a.md')), ['/tmp/a.md']);
  });

  test('LB-TT-06 collects every path from a batch edit', () => {
    const payload = {
      tool_name: 'multi_replace_string_in_file',
      tool_input: { replacements: [{ filePath: '/tmp/a.md' }, { filePath: '/tmp/b.md' }] },
    };
    assert.deepStrictEqual(filePathsOf(payload), ['/tmp/a.md', '/tmp/b.md']);
  });

  test('LB-TT-07 dedupes a path repeated across a batch', () => {
    const payload = {
      tool_input: { filePath: '/tmp/a.md', replacements: [{ filePath: '/tmp/a.md' }] },
    };
    assert.deepStrictEqual(filePathsOf(payload), ['/tmp/a.md']);
  });

  test('LB-TT-08 ignores non-string path values', () => {
    assert.deepStrictEqual(filePathsOf({ tool_input: { file_path: null, filePath: 12 } }), []);
  });

  test('LB-TT-09 returns nothing for a payload that touches no file', () => {
    assert.deepStrictEqual(filePathsOf({ tool_input: { command: 'ls' } }), []);
    assert.deepStrictEqual(filePathsOf({}), []);
  });

  test('LB-TT-10 names the tool from either envelope', () => {
    assert.strictEqual(toolNameOf(snakeEdit('/tmp/a.md')), 'Edit');
    assert.strictEqual(toolNameOf({ toolName: 'read_file' }), 'read_file');
    assert.strictEqual(toolNameOf({}), '');
  });

  test('LB-TT-11 recognises a read whatever the host calls it', () => {
    assert.strictEqual(isMutatingPayload({ tool_name: 'Read' }), false);
    assert.strictEqual(isMutatingPayload({ tool_name: 'read_file' }), false);
    assert.strictEqual(isMutatingPayload({ tool_name: 'list_dir' }), false);
  });

  test('LB-TT-12 recognises a write whatever the host calls it', () => {
    assert.ok(isMutatingPayload(snakeEdit('/tmp/a.md')));
    assert.ok(isMutatingPayload(camelEdit('/tmp/a.md')));
  });

  test('LB-TT-13 judges an unnamed tool by its arguments', () => {
    assert.strictEqual(isMutatingPayload({ tool_input: { filePath: '/tmp/a.md' } }), false);
    assert.ok(isMutatingPayload({ tool_input: { filePath: '/tmp/a.md', content: 'x' } }));
    assert.ok(isMutatingPayload({ tool_input: { replacements: [{ filePath: '/tmp/a.md' }] } }));
  });
});
