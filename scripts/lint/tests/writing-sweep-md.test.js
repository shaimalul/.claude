/**
 * WR writing-for-agents: the Markdown rules that hold a skill to its mechanics.
 * A SKILL.md stays under 250 lines, a model-invocable skill's description names
 * its trigger, and a load names a skill that exists and that a skill may load.
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { lintMarkdown } = require('../md-rules');
const { CONFIG_DIR, listAgentMarkdown } = require('../../lib/config-inventory');

const SKILL = 'skills/demo/SKILL.md';
const frontmatter = (description, extra = []) => ['---', 'name: demo', `description: ${description}`, ...extra, '---', '', '# Demo', ''];
const rulesOf = (relPath, lines) => lintMarkdown(relPath, lines.join('\n')).map(problem => `${problem.line} ${problem.ruleId}`);

describe('WR writing-for-agents Markdown rules', () => {
  test('a SKILL.md over 250 lines is flagged; a supporting file is not', () => {
    const long = [...frontmatter('Demo. Use when testing.'), ...Array.from({ length: 250 }, (_, index) => `Line ${index}.`)];
    assert.deepEqual(rulesOf(SKILL, long), ['1 md/skill-length']);
    assert.deepEqual(rulesOf('skills/demo/GUIDE.md', ['# Guide', ...long.slice(8)]), []);
  });

  test('a model-invocable skill whose description names no trigger is flagged', () => {
    assert.deepEqual(rulesOf(SKILL, frontmatter('Patterns for demos.')), ['3 md/description-trigger']);
    assert.deepEqual(rulesOf(SKILL, frontmatter('Patterns for demos. Use when writing a demo.')), []);
    assert.deepEqual(rulesOf(SKILL, frontmatter('Ship a demo', ['disable-model-invocation: true'])), []);
  });

  test('a load or Extends naming a missing or user-invoked skill is flagged', () => {
    const body = ['1. Load `tdd`, then load `no-such-skill`', '2. Load `commit-all` for the commit', 'Extends: `plan-base`', '```text', 'Load `missing-in-code`', '```'];
    assert.deepEqual(rulesOf(SKILL, [...frontmatter('Demo. Use when testing.'), ...body]), ['8 md/skill-ref', '9 md/skill-ref']);
  });

  test('every agent, skill, and rule file in this repo passes the skill rules it can fail today', () => {
    const files = listAgentMarkdown().map(file => path.relative(CONFIG_DIR, file));
    const problems = files.flatMap(relPath => lintMarkdown(relPath, fs.readFileSync(path.join(CONFIG_DIR, relPath), 'utf8'))
      .filter(problem => ['md/description-trigger', 'md/skill-ref'].includes(problem.ruleId))
      .map(problem => `${relPath}:${problem.line} ${problem.message}`));
    assert.deepEqual(problems, []);
  });
});

// A daily-task skill draft: the bad one raises every rule expect.json names, its good twin raises none
describe('WR writing-for-agents daily-task draft', () => {
  const dir = path.join(__dirname, 'writing-fixtures', 'writing-for-agents');
  const expected = JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8'));
  Object.entries(expected).forEach(([bad, { path: relPath, rules }]) => {
    test(`${bad} raises ${rules.join(', ')}, and its good twin is clean`, () => {
      const raised = lintMarkdown(relPath, fs.readFileSync(path.join(dir, bad), 'utf8')).map(problem => problem.ruleId);
      assert.deepEqual(rules.filter(rule => !raised.includes(rule)), [], raised.join(', '));
      assert.deepEqual(lintMarkdown(relPath, fs.readFileSync(path.join(dir, bad.replace(/^bad\//, 'good/')), 'utf8')), []);
    });
  });
});
