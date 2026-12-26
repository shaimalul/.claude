/**
 * A module's public surface is a list of names: `export * from './x'` hides
 * what is exported, leaks internals added later, and can collide silently.
 * `export * as name from './x'` names the namespace and passes. An index
 * file that only re-exports, outside a package entry, is `no-barrel-index`'s,
 * so it is not reported twice.
 */

const fs = require('fs');
const path = require('path');

const INDEX = /^index\.[cm]?[jt]sx?$/;

function isPackageEntry(filename) {
  const dir = path.dirname(filename);
  if (fs.existsSync(path.join(dir, 'package.json'))) return true;
  return path.basename(dir) === 'src' && fs.existsSync(path.join(dir, '..', 'package.json'));
}

const isReexport = statement => ['ExportAllDeclaration', 'ExportNamedDeclaration'].includes(statement.type) && Boolean(statement.source);
const isBarrel = (filename, program) => INDEX.test(path.basename(filename)) && !isPackageEntry(filename) && program.body.every(isReexport);

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No export *; list the exported names' },
    messages: { all: "export * from '{{source}}' hides the public surface. List the names: export { a, b } from '{{source}}', and export type { T } for types." },
    schema: [],
  },
  create(context) {
    if (isBarrel(context.filename, context.sourceCode.ast)) return {};
    return {
      ExportAllDeclaration(node) {
        if (!node.exported) context.report({ node, messageId: 'all', data: { source: node.source.value } });
      },
    };
  },
};
