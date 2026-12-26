/**
 * An effect that only resets state to fixed values when a prop changes adds a
 * render with stale state first. Give the component a `key` from that prop,
 * so React starts it fresh.
 */

const { calleeName, isEffectCall, isFunction } = require('../ast');
const { componentAround, stateSetters } = require('../react-ast');

/** A value fixed at write time: a literal, null, undefined, or an empty array or object */
function isFixed(node) {
  if (node.type === 'Literal') return true;
  if (node.type === 'Identifier') return node.name === 'undefined';
  if (node.type === 'TemplateLiteral') return node.expressions.length === 0;
  if (node.type === 'UnaryExpression') return node.argument.type === 'Literal';
  return (node.type === 'ArrayExpression' && !node.elements.length) || (node.type === 'ObjectExpression' && !node.properties.length);
}

function onlyResets(callback, setters) {
  const body = callback.body.type === 'BlockStatement' ? callback.body.body : [{ type: 'ExpressionStatement', expression: callback.body }];
  return body.length > 0 && body.every(statement => {
    const call = statement.type === 'ExpressionStatement' && statement.expression;
    return call?.type === 'CallExpression' && setters.has(calleeName(call.callee)) && call.arguments.length === 1 && isFixed(call.arguments[0]);
  });
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'Reset state with a key, not an effect' },
    messages: { reset: "This effect only resets state when its dependencies change. Render the component with key={...} from that value instead, so React resets it; keep the effect only if some state must survive." },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const [callback, deps] = node.arguments;
        if (!isEffectCall(node) || !isFunction(callback) || deps?.type !== 'ArrayExpression' || !deps.elements.length) return;
        const component = componentAround(context, node);
        if (component && onlyResets(callback, stateSetters(component))) context.report({ node, messageId: 'reset' });
      },
    };
  },
};
