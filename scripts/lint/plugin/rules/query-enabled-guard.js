/**
 * A query whose key holds a value that may be empty (a route param, an
 * optional chain, `?? ''`) is disabled until the value exists, so it never
 * fires a request like /api/items/ with the id missing.
 */

const { calleeName } = require('../ast');

const QUERY_CALLS = /(?:^|\.)(?:useQuery|useInfiniteQuery)$/;

const unwrap = node => (node?.type === 'TSAsExpression' || node?.type === 'TSNonNullExpression' ? unwrap(node.expression) : node);
const isEmptyFallback = node => node?.type === 'LogicalExpression' && ['??', '||'].includes(node.operator) && node.right.type === 'Literal' && node.right.value === '';
const mayBeEmpty = node => unwrap(node)?.type === 'ChainExpression' || isEmptyFallback(unwrap(node));

/** The `const` initializer an identifier points to, found through its scope */
function initOf(context, identifier) {
  for (let scope = context.sourceCode.getScope(identifier); scope; scope = scope.upper) {
    const variable = scope.set.get(identifier.name);
    if (variable) return variable.defs[0]?.node?.type === 'VariableDeclarator' && variable.defs[0].node.id === variable.defs[0].name ? variable.defs[0].node.init : null;
  }
  return null;
}

function queryParts(node) {
  const objects = node.arguments.filter(arg => arg.type === 'ObjectExpression');
  const keyProperty = objects.flatMap(arg => arg.properties).find(property => property.key?.name === 'queryKey');
  const keys = node.arguments[0]?.type === 'ArrayExpression' ? node.arguments[0] : keyProperty?.value;
  const isGuarded = objects.some(arg => arg.properties.some(property => property.key?.name === 'enabled'));
  return { keys: keys?.type === 'ArrayExpression' ? keys.elements : [], isGuarded };
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    docs: { description: 'Queries keyed on a value that may be empty set `enabled`' },
    messages: { guard: "Query key uses '{{name}}', which may be empty. Add enabled: Boolean({{name}}) so the query waits for it." },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!QUERY_CALLS.test(calleeName(node.callee))) return;
        const { keys, isGuarded } = queryParts(node);
        if (isGuarded) return;
        const empty = keys.find(key => mayBeEmpty(key) || (key?.type === 'Identifier' && mayBeEmpty(initOf(context, key))));
        if (empty) context.report({ node: empty, messageId: 'guard', data: { name: context.sourceCode.getText(empty) } });
      },
    };
  },
};
