/**
 * A `<button>` states its type. With no type it submits the form around it,
 * so a "Cancel" or "Add row" button inside a form posts the form.
 */

const { tagName, attribute, hasSpread, literalAttribute } = require('../jsx');

const TYPES = new Set(['button', 'submit', 'reset']);

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'A <button> has an explicit, valid type' },
    messages: {
      missing: '<button> has no type, so it submits the form around it. Add type="button" (type="submit" only for the form\'s submit button).',
      invalid: '<button type="{{type}}"> is not a button type. Use "button", "submit", or "reset".',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (tagName(node.name) !== 'button' || hasSpread(node)) return;
        if (!attribute(node, 'type')) return context.report({ node, messageId: 'missing' });
        const type = literalAttribute(node, 'type');
        if (type !== null && !TYPES.has(type)) context.report({ node, messageId: 'invalid', data: { type } });
      },
    };
  },
};
