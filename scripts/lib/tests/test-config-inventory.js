/**
 * The list of Markdown files the style checks read: this setup's own files,
 * without the skills Claude syncs from claude.ai into skills/synced/.
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LIB = path.resolve(__dirname, '..');

/** A scratch config whose inventory module sees only the files written into it */
function scratchInventory(files) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'inventory-')));
  ['config-inventory.js', 'skill-frontmatter.js', 'files.js'].forEach(name => {
    fs.mkdirSync(path.join(root, 'scripts/lib'), { recursive: true });
    fs.copyFileSync(path.join(LIB, name), path.join(root, 'scripts/lib', name));
  });
  ['agents/a.md', 'rules/r.md', ...files].forEach(name => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), '# Title\n');
  });
  return { root, inventory: require(path.join(root, 'scripts/lib/config-inventory.js')) };
}

describe('listAgentMarkdown', () => {
  test('lists agents, skills, and rules, and leaves out synced skills and packages', () => {
    const { root, inventory } = scratchInventory(['skills/tdd/SKILL.md', 'skills/tdd/more.md', 'skills/synced/x/SKILL.md', 'skills/tdd/node_modules/p/README.md']);
    try {
      const names = inventory.listAgentMarkdown().map(file => path.relative(root, file)).sort();
      assert.deepEqual(names, ['agents/a.md', 'rules/r.md', 'skills/tdd/SKILL.md', 'skills/tdd/more.md']);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
