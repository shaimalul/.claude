/**
 * Every bare module an emitted .d.ts names is part of the package's public
 * contract, so package.json must declare it (npm-package-patterns). Only the
 * build output is read: the folder of `types`/`typings`, else dist, build,
 * lib, or types. A package's @types/x declares x.
 */

const fs = require('fs');
const path = require('path');
const { builtinModules } = require('module');

const SPECIFIER = /\bimport\(\s*['"]([^'"]+)['"]\s*\)|\bfrom\s+['"]([^'"]+)['"]|\bimport\s+['"]([^'"]+)['"]|\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
const BUILTINS = new Set(builtinModules);
const OUTPUT_DIRS = ['dist', 'build', 'lib', 'types'];
const MAX_FILES = 5000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** The package a specifier resolves to: `@scope/name` or `name`; null for relative paths and built-ins */
function packageOf(specifier) {
  if (/^(?:\.|\/|node:)/.test(specifier)) return null;
  const parts = specifier.split('/');
  const name = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  return BUILTINS.has(name) ? null : name;
}

/** The module an @types package covers: @types/express -> express, @types/scope__name -> @scope/name */
const typedModule = name => (name.startsWith('@types/') ? name.slice(7).replace(/^(.+)__(.+)$/, '@$1/$2') : name);

function outputDirs(packageDir, manifest) {
  const declared = [manifest.types, manifest.typings].filter(entry => typeof entry === 'string').map(entry => path.dirname(entry));
  const dirs = declared.length ? declared : OUTPUT_DIRS;
  return [...new Set(dirs)].map(dir => path.resolve(packageDir, dir)).filter(dir => dir.startsWith(packageDir) && fs.existsSync(dir));
}

function declarationFiles(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (found.length >= MAX_FILES) break;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') declarationFiles(full, found);
    else if (entry.isFile() && /\.d\.[cm]?ts$/.test(entry.name) && fs.statSync(full).size <= MAX_FILE_BYTES) found.push(full);
  }
  return found;
}

/** Undeclared modules as { module, file } (the first file naming each), sorted by module */
function undeclaredTypeImports(packageDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8')) || {};
  const declared = new Set([manifest.name, ...Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }).map(typedModule)]);
  const found = new Map();
  outputDirs(packageDir, manifest).flatMap(dir => declarationFiles(dir)).forEach(file => {
    for (const match of fs.readFileSync(file, 'utf8').matchAll(SPECIFIER)) {
      const name = packageOf(match.slice(1).find(Boolean));
      if (name && !declared.has(name) && !found.has(name)) found.set(name, file);
    }
  });
  return [...found].map(([module, file]) => ({ module, file })).sort((a, b) => a.module.localeCompare(b.module));
}

module.exports = { undeclaredTypeImports };
