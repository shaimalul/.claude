/**
 * A component is never declared inside another component: React sees a new
 * component type on every render, so it remounts the subtree and loses its
 * state and focus.
 */

const { functionName, isComponent, componentAround } = require('../react-ast');

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No component declared inside another component' },
    messages: { nested: "Component '{{name}}' is declared inside '{{parent}}', so it remounts on every render. Move it to module level (or its own file) and pass what it needs as props." },
    schema: [],
  },
  create(context) {
    const check = node => {
      if (!isComponent(context, node)) return;
      const parent = componentAround(context, node);
      if (parent) context.report({ node, messageId: 'nested', data: { name: functionName(node), parent: functionName(parent) } });
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
};
