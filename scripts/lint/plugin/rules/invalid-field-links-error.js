/**
 * A field marked invalid points at its error message, so a screen reader reads
 * the error when the field gets focus (WCAG 3.3.1). Checked on DOM form fields.
 */

const { tagName, hasSpread, hasAnyAttribute } = require('../jsx');

const FIELDS = new Set(['input', 'textarea', 'select']);

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'An aria-invalid field links its error message' },
    messages: { link: 'Field has aria-invalid but no link to its error message. Add aria-describedby (or aria-errormessage) with the id of the error text.' },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!FIELDS.has(tagName(node.name)) || hasSpread(node) || !hasAnyAttribute(node, ['aria-invalid'])) return;
        if (!hasAnyAttribute(node, ['aria-describedby', 'aria-errormessage'])) context.report({ node, messageId: 'link' });
      },
    };
  },
};
