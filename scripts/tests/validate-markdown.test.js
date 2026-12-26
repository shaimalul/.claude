/**
 * MD: every Markdown file an agent reads closes each code fence it opens. An open
 * fence turns the rest of the file into a code block, so the rules after it stop
 * reading as instructions.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { CONFIG_DIR, listAgentMarkdown } = require('../lib/config-inventory');
const { lintMarkdown, unclosedFenceLine } = require('../lint/md-rules');
const { kindOf } = require('../lint/file-kinds');

/** Every .md file agents read, plus README and CLAUDE.md */
const markdownFiles = () => [...['README.md', 'CLAUDE.md'].map(name => path.join(CONFIG_DIR, name)), ...listAgentMarkdown()];

describe('MD Markdown structure', () => {
  test('MD-01 no agent, skill, rule, or README file ends inside an open code fence', () => {
    const broken = markdownFiles()
      .map(file => ({ file: path.relative(CONFIG_DIR, file), line: unclosedFenceLine(fs.readFileSync(file, 'utf8')) }))
      .filter(({ line }) => line > 0)
      .map(({ file, line }) => `${file}: fence opened at line ${line} never closes`);
    assert.deepEqual(broken, []);
  });
});

/** Problems of one Markdown rule across every agent-read file the linter owns */
function problemsOf(ruleId) {
  return markdownFiles()
    .filter(file => kindOf(file) === 'markdown')
    .flatMap(file => {
      const relative = path.relative(CONFIG_DIR, file).replace(/\\/g, '/');
      return lintMarkdown(relative, fs.readFileSync(file, 'utf8'))
        .filter(problem => problem.ruleId === ruleId)
        .map(problem => `${relative}:${problem.line} ${problem.message}`);
    });
}

// Bold is checked only on new text (lint-on-edit): older files still carry it until a section is rewritten
describe('MD Markdown style holds across the repo', () => {
  test('MD-02 every code fence names a language', () => assert.deepEqual(problemsOf('md/fence-language'), []));
  test('MD-03 list items use a hyphen', () => assert.deepEqual(problemsOf('md/bullet'), []));
  test('MD-04 headings stay within the depth the file kind allows', () => assert.deepEqual(problemsOf('md/heading-depth'), []));
  test('MD-06 headings use # notation, never an underline', () => assert.deepEqual(problemsOf('md/atx-heading'), []));
  test('MD-05 every file has exactly one h1', () => assert.deepEqual(problemsOf('md/single-h1'), []));
});
