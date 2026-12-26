/**
 * Shared shape of a file-rule problem.
 */

const problem = (ruleId, line, message) => ({ ruleId, line, column: 1, message });

/** Lines with their 1-based numbers */
const numbered = text => text.split('\n').map((content, index) => ({ line: index + 1, text: content }));

module.exports = { problem, numbered };
