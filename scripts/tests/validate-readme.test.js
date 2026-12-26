/**
 * DOC: the README is backed by the setup. Every skill, agent, rule, hook
 * script, setup script, npm script, and tracked top-level entry is
 * named in it, every relative link resolves, and every path it calls gitignored
 * is in .gitignore. A README that drifts from the files fails here.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const { CONFIG_DIR, listSkills, listAgents, listRules, listHookScripts } = require('../lib/config-inventory');

const read = rel => fs.readFileSync(path.join(CONFIG_DIR, rel), 'utf8');
const README = read('README.md');
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Named in backticks, optionally as a slash command, a folder, or with arguments */
const isNamed = name => new RegExp('`/?' + escape(name) + '/?[` ]').test(README);
const missing = names => names.filter(name => !isNamed(name));

/** Relative link targets outside code fences, without URL schemes or bare anchors */
function relativeLinks(markdown) {
  const prose = markdown.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '');
  return [...prose.matchAll(/\]\(<?([^)\s>]+)>?\)/g)]
    .map(([, target]) => target.split('#')[0])
    .filter(target => target && !/^[a-z]+:/i.test(target));
}

function trackedTopLevel() {
  const files = execFileSync('git', ['ls-files'], { cwd: CONFIG_DIR, encoding: 'utf8' })
    .split('\n')
    .filter(file => file && fs.existsSync(path.join(CONFIG_DIR, file)));
  return [...new Set(files.map(file => file.split('/')[0]))];
}

describe('DOC README is backed by the setup', () => {
  test('DOC-01 every skill is named', () => {
    assert.deepEqual(missing(listSkills().map(skill => skill.dirName)), []);
  });

  test('DOC-02 every agent is named', () => {
    assert.deepEqual(missing(listAgents().map(agent => agent.dirName)), []);
  });

  test('DOC-03 every rule file is named', () => {
    assert.deepEqual(missing(listRules().map(file => file.name.replace(/\.md$/, ''))), []);
  });

  test('DOC-04 every hook script and setup script is named', () => {
    const hookScripts = listHookScripts().map(file => file.name);
    const setupScripts = fs.readdirSync(path.join(CONFIG_DIR, 'scripts')).filter(name => /\.(js|sh)$/.test(name));
    assert.deepEqual(missing([...hookScripts, ...setupScripts]), []);
  });

  test('DOC-05 every npm script is named', () => {
    const scripts = Object.keys(JSON.parse(read('package.json')).scripts);
    const unnamed = scripts.filter(name => !README.includes(name === 'test' ? 'npm test' : `npm run ${name}`));
    assert.deepEqual(unnamed, []);
  });

  test('DOC-07 every tracked top-level file and folder is named', () => {
    assert.deepEqual(missing(trackedTopLevel()), []);
  });

  test('DOC-08 every relative link resolves', () => {
    const broken = relativeLinks(README).filter(target => !fs.existsSync(path.join(CONFIG_DIR, target)));
    assert.deepEqual(broken, []);
  });

  test('DOC-09 every path the README calls gitignored is in .gitignore', () => {
    const line = README.split('\n').find(text => text.startsWith('Gitignored, machine-local:'));
    assert.ok(line, 'README has a "Gitignored, machine-local:" line');
    const ignored = new Set(read('.gitignore').split('\n').map(entry => entry.trim()).filter(Boolean));
    const claimed = [...line.matchAll(/`([^`]+)`/g)].map(([, entry]) => entry);
    assert.deepEqual(claimed.filter(entry => !ignored.has(entry)), []);
  });

  test('DOC-10 the Which Entry Point router names every command', () => {
    const router = read('CLAUDE.md').split('## Which Entry Point')[1] || '';
    const commands = listSkills()
      .filter(skill => skill.frontmatter['user-invocable'] !== 'false')
      .map(skill => skill.dirName);
    assert.deepEqual(commands.filter(name => !router.includes(`/${name}`)), []);
  });
});
