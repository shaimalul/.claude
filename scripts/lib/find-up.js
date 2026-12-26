/**
 * Find the nearest folder at or above a start folder that holds one of the
 * given names, never climbing past `stop` when one is given.
 */

const fs = require('fs');
const path = require('path');

/** `{ dir, name }` of the first match, or null */
function findUp(start, names, stop) {
  const limit = stop ? path.resolve(stop) : null;
  for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
    const name = names.find(candidate => fs.existsSync(path.join(dir, candidate)));
    if (name) return { dir, name };
    if (dir === limit || dir === path.dirname(dir)) return null;
  }
}

module.exports = { findUp };
