/**
 * Tests for scripts/lib/hook-identity.js : flat hook
 * entries, the run-node.sh wrapper, and the ~/.claude config root.
 *
 * Run: node --test scripts/lib/tests/test-hook-identity.js
 */

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const { getHookIdentity, getEntryIdentity, repoScriptPath } = require('../hook-identity');

const HOME = '/Users/someone';
const WRAPPED = `${HOME}/.claude/scripts/hooks/run-node.sh ${HOME}/.claude/scripts/hooks/session-start.js`;

describe('hook identity', () => {
  it('sees through the run-node.sh wrapper', () => {
    assert.equal(getHookIdentity(WRAPPED, HOME), 'scripts/hooks/session-start.js');
  });

  it('treats the template and rendered forms as one hook', () => {
    const template = '__HOME__/.claude/scripts/hooks/run-node.sh __HOME__/.claude/scripts/hooks/session-start.js';
    assert.equal(getHookIdentity(template, HOME), getHookIdentity(WRAPPED, HOME));
  });

  it('reads a flat entry', () => {
    assert.equal(getEntryIdentity({ type: 'command', command: WRAPPED }, HOME), 'scripts/hooks/session-start.js');
  });

  it('resolves the script a wrapped command runs', () => {
    assert.equal(repoScriptPath(WRAPPED, HOME), path.join(HOME, '.claude', 'scripts/hooks/session-start.js'));
  });

  it('keeps the play-sound argument in the identity', () => {
    assert.equal(getHookIdentity(`bash ${HOME}/.claude/scripts/hooks/play-sound.sh notify`, HOME), 'scripts/hooks/play-sound.sh notify');
  });
});
