/**
 * Which problems an edit added. A problem is keyed by its rule and the text of
 * its line, so it survives lines moving. File-level rules key by rule alone, and
 * size rules count as new when their measured number grew.
 */

const FILE_LEVEL = new Set(['max-lines', 'claude-rules/no-barrel-index', 'md/single-h1']);
const SIZED = new Set(['max-lines', 'claude-rules/max-function-lines', 'max-depth', 'claude-rules/max-class-lines']);

const normalize = line => (line || '').trim().replace(/\s+/g, ' ');

function keyOf(problem, lines) {
  return FILE_LEVEL.has(problem.ruleId) ? problem.ruleId : `${problem.ruleId}\u0000${normalize(lines[problem.line - 1])}`;
}

const sizeOf = problem => Number((/\((\d+)\)|(\d+) lines/.exec(problem.message) || []).slice(1).find(Boolean) ?? 0);

/**
 * Problems in `after` that `before` did not have.
 * @param before problems of the earlier text, or null when the file is new
 */
function addedProblems(before, beforeText, after, afterText) {
  if (!before) return after;
  const beforeLines = beforeText.split('\n');
  const afterLines = afterText.split('\n');
  const earlier = new Map();
  before.forEach(problem => {
    const key = keyOf(problem, beforeLines);
    earlier.set(key, [...(earlier.get(key) || []), problem]);
  });
  return after.filter(problem => {
    const matches = earlier.get(keyOf(problem, afterLines));
    if (!matches?.length) return true;
    const match = matches.shift();
    return SIZED.has(problem.ruleId) && sizeOf(problem) > sizeOf(match);
  });
}

module.exports = { addedProblems };
