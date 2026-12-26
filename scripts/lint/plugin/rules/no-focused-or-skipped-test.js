/**
 * `.only` silently drops every other test from the run, and `.skip` hides a
 * test that no longer passes. Neither may land: fix or delete the test.
 */

const { calleeName } = require('../ast');

const TEST_ROOTS = new Set(['it', 'test', 'describe', 'suite', 'specify', 'bench']);
const PREFIXED = new Set(['xit', 'xtest', 'xdescribe', 'xcontext', 'fit', 'fdescribe', 'fcontext']);

const isTitle = node => node?.type === 'Literal' || node?.type === 'TemplateLiteral' || node?.type === 'BinaryExpression' && node.operator === '+';

/**
 * 'only' or 'skip' when the call declares a focused or skipped test, else null.
 * A call with no title is a runtime skip (Playwright `test.skip(cond)`, `test.skip()` in a body), which is allowed.
 */
function modifierOf(callee, args) {
  const name = calleeName(callee);
  if (PREFIXED.has(name)) return name.startsWith('x') ? 'skip' : 'only';
  const [root, ...rest] = name.split('.');
  if (!TEST_ROOTS.has(root)) return null;
  const modifier = rest.find(part => part === 'only' || part === 'skip') || null;
  return modifier && (isTitle(args[0]) || rest.includes('each')) ? modifier : null;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'No focused (.only) or skipped (.skip) tests' },
    messages: {
      only: '.only runs this test alone and silently drops the rest of the suite. Remove it.',
      skip: 'A skipped test hides a failure. Fix the test or delete it; never skip it.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        // The callee of `it.only(...)`, not the inner member of `it.only.each(...)(...)`
        if (node.parent?.type === 'CallExpression' && node.parent.callee === node) return;
        const declaring = node.callee.type === 'CallExpression' ? node.callee : node;
        const modifier = modifierOf(declaring.callee, declaring === node ? node.arguments : [node.arguments[0]]);
        if (modifier) context.report({ node, messageId: modifier });
      },
    };
  },
};
