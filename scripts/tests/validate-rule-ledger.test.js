/**
 * LED: every hard rule in the prose has an owner. A rule a script can check
 * names that check; any other rule is marked `judgment` with the reason. A new
 * NEVER/MUST/ALWAYS line fails here until it is listed in
 * scripts/lint/rule-ledger.json, which keeps the push to move rules into scripts.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { hardRules, readLedger, keyOf, checkExists } = require('../lint/rule-ledger');

const HOW_TO =
  'Run `node scripts/lint/rule-ledger.js` for the entries to add. Prefer a check (lint rule, hook, validator ID); use "judgment" with a "why" only when no script can check the rule.';

describe('LED rule ledger', () => {
  const rules = hardRules();
  const ledger = readLedger();

  test('LED-01 every hard rule in the prose is listed in the ledger', () => {
    const listed = new Set(ledger.map(keyOf));
    const missing = rules.filter(rule => !listed.has(keyOf(rule))).map(rule => `${rule.file}: ${rule.text}`);
    assert.deepEqual(missing, [], HOW_TO);
  });

  test('LED-02 every ledger entry still matches a line in the prose', () => {
    const present = new Set(rules.map(keyOf));
    const stale = ledger.filter(entry => !present.has(keyOf(entry))).map(entry => `${entry.file}: ${entry.text}`);
    assert.deepEqual(stale, [], 'remove or update the entries whose rule text changed');
  });

  test('LED-03 every check an entry names exists', () => {
    const unknown = ledger.filter(entry => !checkExists(entry.enforcedBy)).map(entry => `${entry.file}: ${entry.enforcedBy}`);
    assert.deepEqual(unknown, []);
  });

  test('LED-04 every judgment entry says why no script can check it', () => {
    const unexplained = ledger.filter(entry => entry.enforcedBy === 'judgment' && !(entry.why || '').trim() && entry.why !== '?');
    assert.deepEqual(unexplained.map(entry => `${entry.file}: ${entry.text}`), []);
    assert.deepEqual(ledger.filter(entry => entry.why === '?' || entry.enforcedBy === '?').map(entry => entry.text), []);
  });
});
