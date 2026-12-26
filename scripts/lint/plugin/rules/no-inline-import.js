/**
 * Imports sit at the top of the file: `require()` inside a function hides a
 * dependency. `import()` is code splitting or ESM interop and stays allowed,
 * and so does a `require()` in a try block (an optional dependency) or of a
 * computed path (a loader: the module is only known when the code runs).
 */

const { isFunction } = require('../ast');

/** The nearest function around `node`, or null at module level */
function enclosingFunction(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (isFunction(current)) return current;
  }
  return null;
}

/** Whether `node` sits in the try block of a try statement */
function inTryBlock(node) {
  for (let current = node; current.parent; current = current.parent) {
    if (current.parent.type === 'TryStatement' && current.parent.block === current) return true;
  }
  return false;
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'All imports at the top of the file; no require() inside functions' },
    messages: { inline: 'require() inside a function. Move the import to the top of the file.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'require') return;
        if (node.arguments[0] && node.arguments[0].type !== 'Literal') return;
        if (enclosingFunction(node) && !inTryBlock(node)) context.report({ node, messageId: 'inline' });
      },
    };
  },
};
