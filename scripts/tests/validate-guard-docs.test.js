/**
 * GRD: the Shared-System Writes list in git-workflow matches what git-guardrails
 * enforces. Agents read the list to warn the user before a guarded step, so a
 * guard feature missing from it is a step that gets denied without warning.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');
const { DANGEROUS_PATTERNS } = require('../lib/guard-patterns');

const read = rel => fs.readFileSync(path.join(CONFIG_DIR, rel), 'utf8');
const GUARD_CODE = ['scripts/hooks/git-guardrails.js', 'scripts/lib/guard-patterns.js', 'scripts/lib/gh-writes.js', 'scripts/lib/infra-writes.js', 'scripts/lib/project-scripts.js', 'scripts/lib/make-recipes.js', 'scripts/lib/command-words.js']
  .map(read)
  .join('\n');
const WORKFLOW = read('rules/git-workflow.md').split('## Shared-System Writes')[1] || '';

// [what the list must name, a marker proving the guard implements it]
const FEATURES = [
  ['filter-repo', 'filter-repo'],
  ['semantic-release', 'semantic-release'],
  ['docker push', 'docker'],
  ['npm version', 'npm\\s+version'],
  ['curl', 'curl'],
  ['with `--dry-run`', 'dry-run'],
  ['gh api -X DELETE', 'DELETE'],
  ['make x', "'make'"],
  ['terraform, and the same through `tofu`', "'apply'"],
  ['kubectl: `apply`', 'kubectl'],
  ['helm: `install`', "'install'"],
  ['stash drop', 'stash'],
  ['MCP push, merge, and delete', 'push_files'],
];

describe('GRD guard behaviour is listed for agents', () => {
  // Each deny names its tool and verb, like 'kubectl rollout undo'; the list names the verb under its tool
  test('GRD-00 git-workflow names every command the guard denies', () => {
    const missing = DANGEROUS_PATTERNS.map(({ description }) => description)
      .map(description => description.replace(/^(?:git|terraform|helm|kubectl|aws(?: s3| \*)?)\s+/, ''))
      .filter(verb => !WORKFLOW.includes(verb));
    assert.deepEqual(missing, []);
  });

  FEATURES.forEach(([term, marker], index) => {
    test(`GRD-${String(index + 1).padStart(2, '0')} git-workflow names ${term}`, () => {
      assert.ok(GUARD_CODE.includes(marker), `the guard no longer has '${marker}'; update this test and git-workflow`);
      assert.ok(WORKFLOW.includes(term), `git-workflow Shared-System Writes does not mention '${term}'`);
    });
  });
});
