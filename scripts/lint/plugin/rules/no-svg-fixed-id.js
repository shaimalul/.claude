/**
 * An id inside inline SVG is global to the page. A fixed id (Figma's
 * `paint0_linear`) collides with every other copy of the component, so its
 * `url(#...)` resolves to the first copy and breaks when that one is hidden.
 */

const { staticString } = require('../ast');

const DEFS = new Set(['linearGradient', 'radialGradient', 'filter', 'clipPath', 'mask', 'pattern', 'symbol', 'marker']);

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'SVG gradient, filter, clip, and mask ids are unique per instance (useId)' },
    messages: { fixed: "Fixed SVG id '{{id}}' on <{{element}}> collides across instances. Use const id = useId() and url(#${id})." },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        const element = node.parent.name?.name;
        if (node.name.name !== 'id' || !DEFS.has(element)) return;
        const value = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : node.value;
        const id = staticString(value);
        if (id !== null) context.report({ node, messageId: 'fixed', data: { id, element } });
      },
    };
  },
};
