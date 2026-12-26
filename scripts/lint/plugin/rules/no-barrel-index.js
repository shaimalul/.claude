/**
 * An index file that only re-exports is a barrel: imports go straight to the
 * source file. A package entry point (next to package.json, or its src/) is
 * the public surface of the package and stays allowed.
 */

const fs = require('fs');
const path = require('path');

const INDEX = /^index\.[cm]?[jt]sx?$/;
const REEXPORT = new Set(['ExportAllDeclaration', 'ExportNamedDeclaration']);

const isReexport = statement => REEXPORT.has(statement.type) && Boolean(statement.source);

function isPackageEntry(filename) {
  const dir = path.dirname(filename);
  if (fs.existsSync(path.join(dir, 'package.json'))) return true;
  return path.basename(dir) === 'src' && fs.existsSync(path.join(dir, '..', 'package.json'));
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'No index barrel files; import directly from the source file' },
    messages: { barrel: 'This index file only re-exports (a barrel). Delete it and import each name from its source file.' },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const filename = context.filename;
        if (!INDEX.test(path.basename(filename)) || isPackageEntry(filename)) return;
        if (node.body.length && node.body.every(isReexport)) context.report({ node, messageId: 'barrel' });
      },
    };
  },
};
