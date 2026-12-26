/**
 * An effect that updates state has a dependency array. Without one it runs
 * after every render, and the update renders again: an endless loop. An
 * effect that only syncs a ref (`ref.current = value`) may run every render.
 */

const { calleeName, some, isEffectCall } = require('../ast');

const UPDATES_STATE = /(?:^|\.)(?:set[A-Z]\w*|dispatch)$/;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    docs: { description: 'Effects that update state have a dependency array' },
    messages: { deps: 'Effect updates state but has no dependency array, so it runs after every render and can loop. Add one: [] for mount only, or the values it reads.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isEffectCall(node) || node.arguments.length !== 1 || !node.arguments[0]) return;
        if (some(context, node.arguments[0], child => child.type === 'CallExpression' && UPDATES_STATE.test(calleeName(child.callee)))) context.report({ node, messageId: 'deps' });
      },
    };
  },
};
