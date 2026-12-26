/**
 * package.json rules from npm-package-patterns, for a package that publishes
 * (a name, not private, and a sign it is consumed as a package: module, exports, types, bin,
 * files, or publishConfig; `main` alone is what `npm init` writes for an app):
 * an exports map, `types` first in every condition object, a `files` allowlist, and `sideEffects` for a
 * package bundlers consume (an ESM `module` field or `import` condition).
 */

const { problem } = require('./common');

const PACKAGE_SIGNS = ['module', 'exports', 'types', 'typings', 'bin', 'files', 'publishConfig'];
const ENTRY_CONDITIONS = new Set(['import', 'require', 'default', 'node', 'browser']);

const parse = text => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** The 1-based line of the first `"key"` in the text, else 1 */
function lineOf(text, key) {
  const index = text.indexOf(`"${key}"`);
  return index < 0 ? 1 : text.slice(0, index).split('\n').length;
}

/** Every condition object inside an exports value: `{ types, import, require }` */
function conditionObjects(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const keys = Object.keys(value);
  const nested = Object.values(value).flatMap(conditionObjects);
  return keys.some(key => ENTRY_CONDITIONS.has(key) || key === 'types') ? [value, ...nested] : nested;
}

function exportsProblems(pkg, text) {
  const line = lineOf(text, 'exports');
  return conditionObjects(pkg.exports).filter(conditions => {
    const keys = Object.keys(conditions);
    return keys.includes('types') && keys[0] !== 'types';
  }).map(() => problem('package-json/types-first', line, 'A "types" condition comes after another condition, so TypeScript matches the other one first. Put "types" first in every condition object.'));
}

const isPublished = pkg => Boolean(pkg.name) && pkg.private !== true && PACKAGE_SIGNS.some(field => pkg[field] !== undefined);
const hasEsm = pkg => Boolean(pkg.module) || JSON.stringify(pkg.exports ?? {}).includes('"import"');

function lintPackageJson(text) {
  const pkg = parse(text);
  if (!pkg || !isPublished(pkg)) return [];
  const problems = [];
  if (pkg.exports === undefined && (pkg.main || pkg.module)) {
    problems.push(problem('package-json/exports-map', lineOf(text, pkg.main ? 'main' : 'module'), 'The package has no "exports" map, so every internal file is importable. Add "exports" with "." (and domain subpaths), keeping "main" and "types" for old resolvers.'));
  }
  if (pkg.files === undefined) problems.push(problem('package-json/files', lineOf(text, 'name'), 'No "files" allowlist, so npm publishes the whole folder (sources, tests, configs). Add "files": ["dist"].'));
  if (hasEsm(pkg) && pkg.sideEffects === undefined) {
    problems.push(problem('package-json/side-effects', lineOf(text, 'name'), 'No "sideEffects" field, so bundlers keep every module. Add "sideEffects": false, or list the files that do have effects (["*.css"]).'));
  }
  return [...problems, ...exportsProblems(pkg, text)];
}

module.exports = { lintPackageJson };
