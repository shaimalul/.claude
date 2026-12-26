/**
 * EX: the code examples skills teach agree with the checks. A block (or the
 * part of a block after a "Good" marker and before a "Bad" one) in CSS, SCSS,
 * Dockerfile, or HCL goes through the same file rules the lint hooks run, so a
 * skill can never teach what the hooks then reject. Rules that judge a whole
 * file (a non-root final stage, a .dockerignore) are left out: a snippet is
 * not a whole file.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const { CONFIG_DIR, listSkills } = require('../lib/config-inventory');
const { lintCss } = require('../lint/file-rules/css');
const { lintDockerfile } = require('../lint/file-rules/dockerfile');
const { lintTerraform } = require('../lint/file-rules/terraform');

const WHOLE_FILE_RULES = new Set(['docker/non-root-user', 'docker/multi-stage', 'docker/dockerignore', 'tf/backend-encrypt']);
const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-examples-'));
fs.writeFileSync(path.join(SCRATCH, '.dockerignore'), '.env*\n');

const LINTERS = {
  css: lintCss,
  scss: lintCss,
  dockerfile: text => lintDockerfile(path.join(SCRATCH, 'Dockerfile'), text),
  hcl: text => lintTerraform(path.join(SCRATCH, 'main.tf'), text),
  terraform: text => lintTerraform(path.join(SCRATCH, 'main.tf'), text),
};

/** Code blocks as { language, text, line } from every Markdown file of the skills */
function codeBlocks(file) {
  const blocks = [];
  let open = null;
  fs.readFileSync(file, 'utf8').split('\n').forEach((content, index) => {
    const fence = /^ {0,3}```(\w*)/.exec(content);
    if (fence && !open) open = { language: fence[1].toLowerCase(), lines: [], line: index + 1 };
    else if (fence && open) {
      blocks.push({ language: open.language, text: open.lines.join('\n'), line: open.line });
      open = null;
    } else if (open) open.lines.push(content);
  });
  return blocks;
}

/** The parts of a block that teach good code: all of it with no markers, else each Good part up to the next Bad */
function goodParts(text) {
  if (!/\b(?:Good|Bad)\b/.test(text)) return [text];
  const parts = [];
  let current = null;
  text.split('\n').forEach(content => {
    const marker = /^\s*(?:\/\/|#|\/\*)\s*(Good|Bad|WRONG|CORRECT)\b/.exec(content)?.[1];
    if (marker) current = /Good|CORRECT/.test(marker) ? [] : null;
    if (marker && current) parts.push(current);
    else if (current && !marker) current.push(content);
  });
  return parts.map(lines => lines.join('\n'));
}

// The config as committed plus new files; ignored local files are left out
const TRACKED = new Set((spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'skills'], { cwd: CONFIG_DIR, encoding: 'utf8' }).stdout || '').split('\n').filter(Boolean).map(file => path.join(CONFIG_DIR, file)));

function exampleProblems() {
  return listSkills().flatMap(skill => {
    const dir = path.dirname(skill.path);
    const files = fs.readdirSync(dir).filter(name => name.endsWith('.md')).map(name => path.join(dir, name)).filter(file => TRACKED.has(file));
    return files.flatMap(file => codeBlocks(file).filter(block => LINTERS[block.language]).flatMap(block =>
      goodParts(block.text).flatMap(part => LINTERS[block.language](part))
        .filter(problem => !WHOLE_FILE_RULES.has(problem.ruleId))
        .map(problem => `${path.relative(CONFIG_DIR, file)}:${block.line} ${problem.ruleId} ${problem.message}`)));
  });
}

describe('EX skill examples agree with the checks', () => {
  test('EX-01 every Good CSS, Dockerfile, and Terraform example passes the file rules', () => {
    try {
      assert.deepEqual(exampleProblems(), []);
    } finally {
      fs.rmSync(SCRATCH, { recursive: true, force: true });
    }
  });
});
