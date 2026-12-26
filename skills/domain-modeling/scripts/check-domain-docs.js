#!/usr/bin/env node
/**
 * Check a repo's domain docs against domain-modeling's formats: every CONTEXT.md
 * (context-rules.js) and every docs/adr folder (adr-rules.js).
 *
 *   node check-domain-docs.js [repo-root]        prints `FAIL <id> <file>:<line> <fix>`; exit 1 on a hit
 *   node check-domain-docs.js --next-adr <dir>   prints the path prefix of the next ADR: <dir>/NNNN-
 */

const fs = require('fs');
const path = require('path');
const { adrProblems, nextAdr } = require('./adr-rules');
const { contextProblems } = require('./context-rules');

const PRUNED = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', 'vendor']);

/** Every CONTEXT.md and docs/adr folder under the root */
function findDocs(root) {
  const contexts = [];
  const adrFolders = [];
  const walk = folder => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory() && !PRUNED.has(entry.name)) {
        if (/(?:^|\/)docs\/adr$/i.test(full)) adrFolders.push(full);
        walk(full);
      } else if (entry.isFile() && entry.name === 'CONTEXT.md') contexts.push(full);
    }
  };
  walk(root);
  return { contexts, adrFolders };
}

function main(args) {
  if (args[0] === '--next-adr') {
    if (!args[1]) throw new Error('usage: check-domain-docs.js --next-adr <adr-folder>');
    console.log(nextAdr(path.resolve(args[1])));
    return 0;
  }
  const root = path.resolve(args[0] || '.');
  const { contexts, adrFolders } = findDocs(root);
  const problems = [
    ...contexts.flatMap(file => contextProblems(fs.readFileSync(file, 'utf8')).map(problem => ({ ...problem, file }))),
    ...adrFolders.flatMap(adrProblems),
  ];
  problems.forEach(({ id, file, line, message }) => console.log(`FAIL ${id} ${path.relative(root, file)}:${line} ${message}`));
  return problems.length > 0 ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
