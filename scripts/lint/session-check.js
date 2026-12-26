/**
 * The problems a change added to a file: lint the file now and as it was
 * before, and keep only the new problems.
 */

const fs = require('fs');
const { lintText } = require('./engine');
const { addedProblems } = require('./baseline');
const { kindOf } = require('./file-kinds');
const { sessionBaseline } = require('./session-baseline');

/** Problems `text` has that `before` did not (`before` null: a new file), each with its file path */
async function addedSince(file, text, before) {
  const after = await lintText(file, text);
  const added = addedProblems(before === null ? null : await lintText(file, before), before || '', after, text);
  return added.map(problem => ({ file, ...problem }));
}

/** Problems the session added to `file` */
async function sessionProblems(sessionId, file) {
  if (!kindOf(file) || !fs.existsSync(file)) return [];
  return addedSince(file, fs.readFileSync(file, 'utf8'), sessionBaseline(sessionId, file));
}

module.exports = { addedSince, sessionProblems };
