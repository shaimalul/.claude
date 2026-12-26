/**
 * A context Provider's value keeps its identity between renders. An object,
 * array, or function built in render is new every time, so every consumer
 * re-renders even when nothing changed.
 */

const { isFunction } = require('../ast');
const { componentAround } = require('../react-ast');

const BUILT = new Set(['ObjectExpression', 'ArrayExpression']);
const isBuilt = node => BUILT.has(node?.type) || isFunction(node);

/** The initializer of a `const name = ...` declared directly in the component body */
function localInit(component, name) {
  const statements = component?.body.type === 'BlockStatement' ? component.body.body : [];
  const declarator = statements.filter(statement => statement.type === 'VariableDeclaration')
    .flatMap(statement => statement.declarations)
    .find(item => item.id.type === 'Identifier' && item.id.name === name);
  return declarator?.init ?? null;
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Context Provider values are memoized' },
    messages: { unstable: 'Provider value is a new object on every render, so every consumer re-renders. Wrap it in useMemo (and its functions in useCallback).' },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        const name = node.parent.name;
        if (node.name.name !== 'value' || name?.type !== 'JSXMemberExpression' || name.property.name !== 'Provider') return;
        const value = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : null;
        const built = isBuilt(value) || (value?.type === 'Identifier' && isBuilt(localInit(componentAround(context, node), value.name)));
        if (built) context.report({ node, messageId: 'unstable' });
      },
    };
  },
};
