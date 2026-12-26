/**
 * Async Testing Library calls are awaited: findBy*, waitFor, and the methods
 * of a userEvent.setup() instance. An un-awaited one lets the test end before
 * the UI settles, so it passes for the wrong reason.
 */

const { calleeName } = require('../ast');

const ASYNC_QUERY = /(?:^|\.)(?:findBy|findAllBy)\w+$|^(?:vi\.)?(?:waitFor|waitForElementToBeRemoved)$/;

const HANDLED = new Set(['AwaitExpression', 'ReturnStatement', 'ArrowFunctionExpression', 'ArrayExpression', 'MemberExpression']);

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Await async Testing Library and user-event calls' },
    messages: { await: "'{{name}}' returns a promise. Await it so the test waits for the UI." },
    schema: [],
  },
  create(context) {
    const users = new Set();
    return {
      VariableDeclarator(node) {
        if (node.init?.type === 'CallExpression' && calleeName(node.init.callee) === 'userEvent.setup') users.add(node.id.name);
      },
      CallExpression(node) {
        const name = calleeName(node.callee);
        const isUserEvent = node.callee.type === 'MemberExpression' && users.has(node.callee.object.name);
        // Cypress commands are chained, never awaited
        if ((!ASYNC_QUERY.test(name) && !isUserEvent) || name.startsWith('cy.')) return;
        const passedToExpect = node.parent.type === 'CallExpression' && calleeName(node.parent.callee) === 'expect';
        if (!HANDLED.has(node.parent.type) && !passedToExpect) context.report({ node, messageId: 'await', data: { name } });
      },
    };
  },
};
