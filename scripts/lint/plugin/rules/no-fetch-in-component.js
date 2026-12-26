/**
 * Client components never fetch: server data comes through React Query hooks
 * that call a service. An async component is a server component (Next.js) and
 * a loader is server code (Remix), so both may fetch.
 */

const { calleeName, isComponentFile, isHttpCall, isFunction, some, isJsx } = require('../ast');

/** The component function around `node`: the outermost PascalCase function that renders JSX, or null */
function componentAround(context, node) {
  let found = null;
  for (let current = node.parent; current; current = current.parent) {
    if (!isFunction(current)) continue;
    const name = current.id?.name || (current.parent?.type === 'VariableDeclarator' ? current.parent.id.name : '');
    if (/^[A-Z]/.test(name || '') && some(context, current.body, isJsx)) found = current;
  }
  return found;
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'No fetch() or HTTP client calls in components' },
    messages: { fetch: '{{name}}() in a component. Fetch in a service and read it through a React Query hook (useQuery / useMutation).' },
    schema: [],
  },
  create(context) {
    if (!isComponentFile(context.filename)) return {};
    return {
      CallExpression(node) {
        const name = calleeName(node.callee);
        if (!isHttpCall(name)) return;
        const component = componentAround(context, node);
        if (component && !component.async) context.report({ node, messageId: 'fetch', data: { name } });
      },
    };
  },
};
