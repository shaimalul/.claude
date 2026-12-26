#!/usr/bin/env node
/**
 * List the modules a package's emitted .d.ts files name that package.json
 * does not declare (lib/dts-deps.js). Exit 1 when any.
 *
 *   node ~/.claude/scripts/lint/dts-deps.js [package dir]
 */

const path = require('path');
const { undeclaredTypeImports } = require('../lib/dts-deps');

const dir = path.resolve(process.argv[2] || '.');
const missing = undeclaredTypeImports(dir);
missing.forEach(({ module, file }) => console.log(`${module} (named in ${path.relative(dir, file)}) is not in dependencies or peerDependencies`));
console.log(`${missing.length} undeclared module(s)`);
process.exitCode = missing.length ? 1 : 0;
