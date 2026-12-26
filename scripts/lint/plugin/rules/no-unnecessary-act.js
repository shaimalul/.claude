/**
 * Testing Library already wraps render, fireEvent, and user-event in act().
 * Wrapping them again adds noise and hides the real cause of an act()
 * warning: an update that finishes after the test stopped waiting.
 */

const { calleeName, isFunction } = require('../ast');

const WRAPPED = /^(?:render|rerender|renderHook|fireEvent(?:\.\w+)?|userEvent\.\w+|user\.\w+|screen\.\w+)$/;

/** The calls a callback runs, unwrapped from awaits; null when it does anything else */
function callsOf(callback) {
  const statements = callback.body.type === 'BlockStatement' ? callback.body.body : [{ type: 'ExpressionStatement', expression: callback.body }];
  const calls = statements.map(statement => {
    const expression = statement.type === 'ExpressionStatement' ? statement.expression : null;
    return expression?.type === 'AwaitExpression' ? expression.argument : expression;
  });
  return calls.every(call => call?.type === 'CallExpression') ? calls : null;
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'test',
    docs: { description: 'No act() around render, fireEvent, or user-event' },
    messages: {
      act: 'Testing Library already wraps render, fireEvent, and user-event in act(). Remove the act() and await what the user sees: findBy* or waitFor.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!/^(?:React\.)?act$/.test(calleeName(node.callee)) || !isFunction(node.arguments[0])) return;
        const calls = callsOf(node.arguments[0]);
        if (calls?.length && calls.every(call => WRAPPED.test(calleeName(call.callee)))) context.report({ node, messageId: 'act' });
      },
    };
  },
};
