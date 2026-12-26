/**
 * Server data is fetched with React Query, never inside useEffect.
 */

const { calleeName, walk, isEffectCall, isHttpCall } = require('../ast');

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'No data fetching inside useEffect' },
    messages: { fetch: '{{name}}() inside useEffect. Use React Query (useQuery) for server data: it handles caching, races, and cancellation.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isEffectCall(node) || !node.arguments[0]) return;
        walk(context, node.arguments[0], child => {
          const name = child.type === 'CallExpression' ? calleeName(child.callee) : '';
          const isBeacon = child.type === 'CallExpression' && child.arguments.some(arg => arg.type === 'ObjectExpression' && arg.properties.some(property => property.key?.name === 'keepalive'));
          if (isHttpCall(name) && !isBeacon) context.report({ node: child, messageId: 'fetch', data: { name } });
        });
      },
    };
  },
};
