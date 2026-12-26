/**
 * CFG: the rule files and hook registrations Claude Code loads.
 *
 * Each of them fails silently: a rule with a misspelled key loads nowhere, and
 * a hook whose command cannot start only logs a warning.
 *
 * Contracts:
 * - rules: https://code.claude.com/docs/en/memory
 * - hooks: https://code.claude.com/docs/en/hooks
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { parseFrontmatter } = require('../lib/skill-frontmatter');
const { CONFIG_DIR, listRules, listRegisteredHooks } = require('../lib/config-inventory');

const TEMPLATE = path.join(CONFIG_DIR, 'settings.template.json');
const EDIT_TOOLS = ['Edit', 'Write', 'NotebookEdit', 'Bash'];
const templateHooks = listRegisteredHooks(TEMPLATE);
const hooksRunning = script => templateHooks.filter(hook => hook.command.endsWith(script));

describe('CFG rules', () => {
  test('CFG-06 at least one rule file is discovered', () => {
    assert.ok(listRules().length > 0);
  });

  listRules().forEach(({ name, path: file }) => {
    const text = fs.readFileSync(file, 'utf8');

    test(`CFG-07 rules/${name} scopes itself with paths, or loads every session`, () => {
      if (!text.startsWith('---')) return;
      const parsed = parseFrontmatter(text.split('\n'));
      assert.ok(parsed, 'frontmatter never closes');
      assert.deepEqual(Object.keys(parsed.fields), ['paths'], 'Claude Code reads only `paths` in a rule');
      assert.match(text, /^paths:\n(?: {2}- ".+"\n)+---$/m, 'list each glob quoted, one per line');
    });
  });
});

describe('CFG hooks', () => {
  templateHooks.forEach(({ event, command, scriptPath }) => {
    const scripts = command.split(/\s+/).filter(part => /\.(?:js|sh)$/.test(part)).map(part => path.basename(part));
    test(`CFG-10 the ${event} hook script exists: ${scripts.join(' ')}`, () => {
      assert.ok(scriptPath && fs.existsSync(scriptPath), `${scriptPath} does not exist`);
    });
  });

  test('CFG-11 every node hook runs through the PATH-resolving wrapper', () => {
    const bare = templateHooks.filter(hook => /\.js\b/.test(hook.command) && !/run-node\.sh /.test(hook.command));
    assert.deepEqual(bare.map(hook => hook.command), [], 'hooks spawn under /bin/sh without nvm on PATH');
  });

  ['config-edit-guard.js', 'edit-content-guard.js', 'skill-gate.js', 'lint-on-edit.js'].forEach(script => {
    test(`CFG-12 ${script} sees every tool that can write a file`, () => {
      const [hook] = hooksRunning(script);
      assert.ok(hook, `${script} is not registered`);
      assert.deepEqual(EDIT_TOOLS.filter(tool => !new RegExp(`^(?:${hook.matcher})$`).test(tool)), []);
    });
  });

  test('CFG-13 git-guardrails sees shell commands and MCP tools', () => {
    const matcher = new RegExp(`^(?:${hooksRunning('git-guardrails.js')[0].matcher})$`);
    assert.ok(matcher.test('Bash') && matcher.test('mcp__github__create_pull_request'));
  });
});

describe('CFG permissions', () => {
  test('CFG-14 a skill can read its own supporting files from every project', () => {
    const { allow } = JSON.parse(fs.readFileSync(TEMPLATE, 'utf8')).permissions;
    assert.ok(allow.includes('Read(~/.claude/skills/**)'), '`Read(**)` covers only the folder the session started in');
  });
});
