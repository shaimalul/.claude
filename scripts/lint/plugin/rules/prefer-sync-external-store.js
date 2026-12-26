/**
 * Copying an external store into state from a subscription in an effect can
 * tear and misses updates between render and subscribe. useSyncExternalStore
 * reads the store safely.
 */

const { calleeName, rootName, some, isEffectCall, isFunction } = require('../ast');

/** `store.subscribe(() => setX(store.getSnapshot()))`: the setter reads the store it subscribed to */
function storeCopy(context, node) {
  if (node.type !== 'CallExpression' || !/\.subscribe$/.test(calleeName(node.callee)) || !isFunction(node.arguments[0])) return '';
  const store = rootName(node.callee);
  const readsStore = child => child.type === 'CallExpression' && rootName(child.callee) === store && child.callee.type === 'MemberExpression';
  const copies = some(context, node.arguments[0].body, child => child.type === 'CallExpression' && /^set[A-Z]/.test(calleeName(child.callee)) && child.arguments.some(arg => some(context, arg, readsStore)));
  return copies ? store : '';
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'Read external stores with useSyncExternalStore' },
    messages: { store: "This effect copies '{{store}}' into state from a subscription. Use useSyncExternalStore({{store}}.subscribe, {{store}}.getSnapshot)." },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isEffectCall(node) || !isFunction(node.arguments[0])) return;
        let store = '';
        some(context, node.arguments[0].body, child => {
          store ||= storeCopy(context, child);
          return Boolean(store);
        });
        if (store) context.report({ node, messageId: 'store', data: { store } });
      },
    };
  },
};
