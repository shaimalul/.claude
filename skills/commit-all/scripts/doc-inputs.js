#!/usr/bin/env node
/**
 * The inputs of commit-all's doc sync for a group's files, run from the repo root:
 * each file's AGENTS.md and CLAUDE.md chain (root first), the cross-cutting docs/ files its path
 * maps to, the files on glossary- or ADR-prone paths, the glossary, and the next ADR.
 *
 *   node doc-inputs.js <file>...
 */

const fs = require('fs');
const path = require('path');
const { nextAdr } = require('../../domain-modeling/scripts/adr-rules');

const GUIDES = ['AGENTS.md', 'CLAUDE.md'];
const DOCS = [
  [/\.(?:ts|tsx|js|jsx|py)$/, 'docs/ARCHITECTURE.md'],
  [/\.(?:test|spec)\.[^/]+$/, 'docs/TESTING.md'],
  [/(?:^|\/)(?:k8s|terraform|helm)\/|(?:^|\/)Dockerfile|^\.github\/workflows\//, 'docs/DEPLOYMENT.md'],
  [/\.(?:tsx|jsx)$/, 'docs/FRONTEND_COMPONENTS.md'],
];
const GLOSSARY_PRONE = /(?:^|\/)(?:agents|workflows|connectors|skills|types|models|domain|entities)\//;
const ADR_PRONE = /(?:^|\/)(?:external|integrations|design-system|types)\/|(?:^|\/)package\.json$/;

const exists = file => fs.existsSync(file);

/** Every guide (AGENTS.md, CLAUDE.md) from the repo root down to the file's folder */
function guideChain(file) {
  const folders = path.dirname(file).split('/').filter(part => part && part !== '.');
  const chain = ['', ...folders.map((_, index) => folders.slice(0, index + 1).join('/'))];
  return chain.flatMap(folder => GUIDES.map(guide => path.join(folder, guide))).filter(exists);
}

function main(files) {
  if (files.length === 0) throw new Error('usage: doc-inputs.js <file>...');
  files.forEach(file => console.log(`${file}: ${guideChain(file).join(' ') || 'no AGENTS.md or CLAUDE.md'}`));
  const docs = [...new Set(DOCS.filter(([pattern]) => files.some(file => pattern.test(file))).map(([, doc]) => doc))].filter(exists);
  console.log(`docs: ${docs.join(' ') || 'none'}`);
  console.log(`glossary-prone: ${files.filter(file => GLOSSARY_PRONE.test(file)).join(' ') || 'none'}`);
  console.log(`adr-prone: ${files.filter(file => ADR_PRONE.test(file)).join(' ') || 'none'}`);
  console.log(`glossary: ${['CONTEXT-MAP.md', 'CONTEXT.md'].find(exists) || 'none'}`);
  console.log(`next-adr: ${path.relative(process.cwd(), nextAdr(path.resolve('docs/adr')))}`);
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
