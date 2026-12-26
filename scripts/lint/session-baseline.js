/**
 * A file's text before the session first edited it: the snapshot the guard
 * kept, else the git HEAD version, else null (the session created the file).
 */

const path = require('path');
const { repoRoot, textAt } = require('./git-files');
const { baselineOf } = require('../lib/edit-state');

function sessionBaseline(sessionId, file) {
  const kept = baselineOf(sessionId, file);
  if (kept !== undefined) return kept;
  const root = repoRoot(path.dirname(file));
  return root ? textAt(root, 'HEAD', file) : null;
}

module.exports = { sessionBaseline };
