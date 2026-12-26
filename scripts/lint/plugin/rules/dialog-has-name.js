/**
 * A dialog has an accessible name, so a screen reader announces what opened
 * (WAI-ARIA: dialog and alertdialog require an author-supplied name).
 */

const { tagName, hasSpread, literalAttribute, hasAnyAttribute } = require('../jsx');

const DIALOG_ROLES = new Set(['dialog', 'alertdialog']);

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'A dialog has an accessible name' },
    messages: { name: 'Dialog has no accessible name. Add aria-labelledby pointing at its visible title (or aria-label when it has none).' },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        const isDialog = tagName(node.name) === 'dialog' || DIALOG_ROLES.has(literalAttribute(node, 'role'));
        if (!isDialog || hasSpread(node) || hasAnyAttribute(node, ['aria-label', 'aria-labelledby'])) return;
        context.report({ node, messageId: 'name' });
      },
    };
  },
};
