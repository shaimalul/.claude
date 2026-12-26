/**
 * An effect that subscribes (a listener, a timer, a subscription) returns the
 * cleanup that undoes it, so nothing outlives the component.
 */

const { calleeName, some, isEffectCall, isFunction } = require('../ast');

const SUBSCRIBES = /(?:^|\.)(?:addEventListener|setInterval|subscribe|observe|on|addListener|requestAnimationFrame)$|^(?:onSnapshot|onAuthStateChanged|onValue|onIdTokenChanged)$/;

/** Whether the effect callback returns something at its own level */
function returnsCleanup(context, callback) {
  if (callback.body.type !== 'BlockStatement') return true;
  let found = false;
  const visit = node => {
    if (!node || found || typeof node.type !== 'string') return;
    if (node.type === 'ReturnStatement' && node.argument) found = true;
    if (isFunction(node) && node !== callback) return;
    for (const key of context.sourceCode.visitorKeys[node.type] || []) [].concat(node[key]).forEach(visit);
  };
  visit(callback.body);
  return found;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Effects that subscribe return a cleanup' },
    messages: { cleanup: 'This effect subscribes but returns no cleanup. Return a function that removes the listener, clears the timer, or unsubscribes.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callback = node.arguments[0];
        if (!isEffectCall(node) || !isFunction(callback)) return;
        const subscribes = some(context, callback.body, child => child.type === 'CallExpression' && SUBSCRIBES.test(calleeName(child.callee)));
        if (subscribes && !returnsCleanup(context, callback)) context.report({ node, messageId: 'cleanup' });
      },
    };
  },
};
