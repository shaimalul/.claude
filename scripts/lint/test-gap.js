/**
 * New logic with no test (rules/testing, tdd): production code the turn
 * changed by MIN_ADDED or more lines while no test file changed in the whole
 * session. A reply that says why no test is needed waives it, so the user sees the reason.
 */

const { readFile } = require('../lib/files');
const { kindOf, isTestFile, isInProject } = require('./file-kinds');

const MIN_ADDED = 5;
const NOT_LOGIC = /\.stor(?:y|ies)\.[jt]sx?$|\.config\.[cm]?[jt]s$|\.d\.ts$/;
const NOISE = /^\s*(?:$|\/\/|\/?\*|import\b|export \{|[)}\];,]+$)/;
const WAIVER = /\bno (?:new )?tests? (?:is |are )?needed\b|\btests? (?:is|are) not needed\b/i;

const isLogicFile = file => kindOf(file) === 'code' && isInProject(file) && !isTestFile(file) && !NOT_LOGIC.test(file);

/** Lines in `after` that `before` does not have, leaving out blanks, comments, imports, and closing brackets */
function addedLines(before, after) {
  const remaining = new Map();
  (before ?? '').split('\n').forEach(line => remaining.set(line.trim(), (remaining.get(line.trim()) ?? 0) + 1));
  return after.split('\n').filter(line => {
    const key = line.trim();
    if (remaining.get(key)) {
      remaining.set(key, remaining.get(key) - 1);
      return false;
    }
    return !NOISE.test(line);
  }).length;
}

const changed = (file, baselineOf) => readFile(file) !== (baselineOf(file) ?? '');

/** The production files this turn grew with logic while no test changed in the session; [] when the reply gives the reason */
function untestedSource({ pending, touched, baselineOf, reply }) {
  if (WAIVER.test(reply || '')) return [];
  if (touched.some(file => kindOf(file) === 'code' && isTestFile(file) && changed(file, baselineOf))) return [];
  return pending.filter(isLogicFile).filter(file => addedLines(baselineOf(file), readFile(file) ?? '') >= MIN_ADDED);
}

module.exports = { untestedSource };
