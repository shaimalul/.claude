/**
 * SKF: each skill's daily-task fixtures go through the whole lint engine.
 * fixtures/<skill>/bad/<path>.fixture must raise every rule its expect.json
 * names; fixtures/<skill>/good/<path>.fixture must raise none. The `.fixture`
 * suffix keeps the files away from the hooks; the test lints them under <path>
 * inside a throwaway project, so the config's path exceptions apply as they would.
 * fixtures/<skill>/package.json.fixture, when present, is that project's package.json.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { lintText } = require('../engine');

const FIXTURES = path.join(__dirname, 'fixtures');
const SUFFIX = '.fixture';

const filesUnder = dir => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter(name => name.endsWith(SUFFIX)) : []);

async function lintFixture(skill, side, relative) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `skf-${skill}-`));
  const manifest = path.join(FIXTURES, skill, `package.json${SUFFIX}`);
  fs.writeFileSync(path.join(root, 'package.json'), fs.existsSync(manifest) ? fs.readFileSync(manifest, 'utf8') : '{ "name": "fixture" }');
  // Every fixture of the side lands on disk, so a rule that reads a neighbour (a .dockerignore) finds it
  for (const other of filesUnder(path.join(FIXTURES, skill, side))) {
    const dest = path.join(root, other.slice(0, -SUFFIX.length));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(FIXTURES, skill, side, other), dest);
  }
  const target = path.join(root, relative.slice(0, -SUFFIX.length));
  const text = fs.readFileSync(path.join(FIXTURES, skill, side, relative), 'utf8');
  try {
    return await lintText(target, text);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const skills = fs.existsSync(FIXTURES) ? fs.readdirSync(FIXTURES).filter(name => fs.statSync(path.join(FIXTURES, name)).isDirectory()) : [];

for (const skill of skills) {
  describe(`SKF ${skill}`, () => {
    const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES, skill, 'expect.json'), 'utf8'));

    test('expect.json names exactly the bad fixtures', () => {
      assert.deepEqual(Object.keys(expected).sort(), filesUnder(path.join(FIXTURES, skill, 'bad')).sort());
    });

    for (const relative of filesUnder(path.join(FIXTURES, skill, 'bad'))) {
      test(`bad ${relative} raises ${(expected[relative] || []).length} rule(s)`, async () => {
        const found = new Set((await lintFixture(skill, 'bad', relative)).map(problem => problem.ruleId));
        const missing = (expected[relative] || []).filter(rule => !found.has(rule));
        assert.deepEqual(missing, [], `not raised; raised: ${[...found].join(', ')}`);
      });
    }

    for (const relative of filesUnder(path.join(FIXTURES, skill, 'good'))) {
      test(`good ${relative} is clean`, async () => {
        const problems = await lintFixture(skill, 'good', relative);
        assert.deepEqual(problems.map(({ ruleId, line, message }) => `${line} ${ruleId} ${message}`), []);
      });
    }
  });
}
