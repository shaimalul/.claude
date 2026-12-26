/** What a project depends on, read from its package.json files. */

const fs = require('fs');
const path = require('path');
const { findUp } = require('../lib/find-up');

/** `{ name, deps }` of the package.json in `dir`; empty when it cannot be read */
function manifestOf(dir) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    return { name: manifest.name, deps: { ...manifest.peerDependencies, ...manifest.devDependencies, ...manifest.dependencies } };
  } catch {
    return { name: undefined, deps: {} };
  }
}

/** Whether `name` is a dependency in `dir`'s package.json or one above it, as in a monorepo with shared tools at the root */
function dependsOn(dir, name) {
  const found = findUp(dir, ['package.json']);
  if (!found) return false;
  const parent = path.dirname(found.dir);
  return Object.hasOwn(manifestOf(found.dir).deps, name) || (parent !== found.dir && dependsOn(parent, name));
}

module.exports = { manifestOf, dependsOn };
