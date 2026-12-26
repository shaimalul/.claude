/**
 * One line per problem, relative to the working folder, capped so a hook's
 * message stays readable.
 */

const path = require('path');

const MAX_LINES = 40;

function formatProblems(problems, cwd) {
  const shown = file => {
    const relative = path.relative(cwd, file);
    return !relative || relative.startsWith('..') ? file : relative;
  };
  const lines = problems.map(({ file, line, ruleId, message }) => `${shown(file)}:${line} ${ruleId} ${message}`);
  if (lines.length <= MAX_LINES) return lines.join('\n');
  return [...lines.slice(0, MAX_LINES), `... and ${lines.length - MAX_LINES} more`].join('\n');
}

module.exports = { formatProblems };
