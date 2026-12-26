/**
 * A component that takes ten or more props is missing an abstraction: group
 * related state in a custom hook, share it through context, or compose
 * children.
 */

const { functionName, isComponent } = require('../react-ast');

const MAX_PROPS = 10;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Components take fewer than 10 props' },
    messages: { many: "Component '{{name}}' takes {{count}} props. Group related ones: a custom hook for related state, context for state 3+ components share, or children for distinct parts." },
    schema: [],
  },
  create(context) {
    const check = fn => {
      const [props] = fn.params;
      if (props?.type !== 'ObjectPattern' || !isComponent(context, fn)) return;
      const count = props.properties.filter(property => property.type === 'Property').length;
      if (count >= MAX_PROPS) context.report({ node: props, messageId: 'many', data: { name: functionName(fn), count: String(count) } });
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
};
