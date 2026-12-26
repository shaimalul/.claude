/**
 * A component that renders nothing returns null, not an empty fragment.
 */

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Return null, not <></>, when rendering nothing' },
    messages: { empty: 'Return null when the component renders nothing, not an empty fragment.' },
    schema: [],
  },
  create(context) {
    return {
      ReturnStatement(node) {
        const value = node.argument;
        if (value?.type === 'JSXFragment' && value.children.every(child => child.type === 'JSXText' && !child.value.trim())) {
          context.report({ node, messageId: 'empty' });
        }
      },
    };
  },
};
