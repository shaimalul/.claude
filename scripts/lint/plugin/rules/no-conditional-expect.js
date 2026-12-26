/**
 * An expect under an if, a ternary, a switch, or a catch runs only on one
 * path, so what the test checks depends on its own data or timing. Assert
 * unconditionally: one test per case, and `rejects` / `toThrow` for errors.
 */

const { calleeName, isFunction } = require('../ast');
const { isTestCall } = require('../test-ast');

// Whether `child` sits on a branch of `node` that may not run
const BRANCH = {
  IfStatement: (node, child) => child !== node.test,
  ConditionalExpression: (node, child) => child !== node.test,
  SwitchCase: (node, child) => child !== node.test,
  CatchClause: () => true,
  LogicalExpression: (node, child) => child === node.right,
};

const isCatchCallback = (node, child) =>
  node.type === 'CallExpression' && calleeName(node.callee).endsWith('.catch') && node.arguments.includes(child);

/** The conditional between an expect and the test that holds it, or null */
function conditionalAbove(node) {
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (isTestCall(parent)) return null;
    // An expect in a helper function runs wherever the helper is called
    if (isFunction(child) && !isCatchCallback(parent, child)) return null;
    if (BRANCH[parent.type]?.(parent, child) || isCatchCallback(parent, child)) return parent;
  }
  return null;
}

const isInTest = node => {
  for (let parent = node.parent; parent; parent = parent.parent) if (isTestCall(parent)) return true;
  return false;
};

module.exports = {
  meta: {
    type: 'problem',
    scope: 'test',
    docs: { description: 'No expect inside a conditional or a catch' },
    messages: {
      conditional: 'This expect runs only when a condition holds, so what the test checks depends on its own data or timing. Give each case its own test (it.each for data cases), and assert errors with `await expect(promise).rejects` / `expect(fn).toThrow()`.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'expect' || !isInTest(node)) return;
        if (conditionalAbove(node)) context.report({ node, messageId: 'conditional' });
      },
    };
  },
};
