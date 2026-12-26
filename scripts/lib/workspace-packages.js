/**
 * The packages of a JS monorepo: every package.json under a folder, a few
 * levels deep, outside node_modules and dot folders. Bounded, so a huge tree
 * cannot slow the guard past its timeout.
 */

const fs = require('fs');
const path = require('path');

const MAX_DEPTH = 3;
const MAX_FOLDERS = 300;
const MAX_FILE_BYTES = 20000;

/** A file's text when it exists and is small enough to judge, else '' */
function readSmall(file) {
  try {
    return fs.statSync(file).size <= MAX_FILE_BYTES ? fs.readFileSync(file, 'utf8') : '';
  } catch {
    return '';
  }
}

/** True when a file exists but is too large to read and judge */
function isTooLarge(file) {
  try {
    return fs.statSync(file).size > MAX_FILE_BYTES;
  } catch {
    return false;
  }
}

/** `{ name, scripts }` of the package.json in `dir`, or null */
function readPackage(dir) {
  try {
    const json = JSON.parse(readSmall(path.join(dir, 'package.json')) || 'null');
    return json ? { dir, name: json.name || '', scripts: json.scripts || {} } : null;
  } catch {
    return null;
  }
}

/** Every package under `root`, the root itself excluded */
function workspacePackages(root) {
  const found = [];
  const queue = [{ dir: root, depth: 0 }];
  let visited = 0;
  while (queue.length > 0 && visited < MAX_FOLDERS) {
    const { dir, depth } = queue.shift();
    visited += 1;
    if (depth > 0) {
      const pkg = readPackage(dir);
      if (pkg) found.push(pkg);
    }
    if (depth >= MAX_DEPTH) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries
      .filter(entry => entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.'))
      .forEach(entry => queue.push({ dir: path.join(dir, entry.name), depth: depth + 1 }));
  }
  return found;
}

module.exports = { readSmall, readPackage, workspacePackages, isTooLarge };
