/**
 * WCAG 2.5.3 Label in Name: when a control shows text, its accessible name
 * contains that text, so a voice-control user can say what they see. Checked
 * when both the aria-label and the visible text are literals.
 */

const { staticString } = require('../ast');

/** The element's visible text when every child is literal text, else null */
function visibleText(element) {
  if (!element.children.length || !element.children.every(child => child.type === 'JSXText')) return null;
  const text = element.children.map(child => child.value).join(' ').replace(/\s+/g, ' ').trim();
  return /[A-Za-z0-9]/.test(text) ? text : null;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'The accessible name contains the visible text (WCAG 2.5.3)' },
    messages: { label: 'aria-label "{{label}}" does not contain the visible text "{{text}}". Start the label with the visible text, or drop aria-label.' },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.name !== 'aria-label') return;
        const label = staticString(node.value?.type === 'JSXExpressionContainer' ? node.value.expression : node.value);
        const text = label === null ? null : visibleText(node.parent.parent);
        if (text && !label.toLowerCase().includes(text.toLowerCase())) context.report({ node, messageId: 'label', data: { label, text } });
      },
    };
  },
};
