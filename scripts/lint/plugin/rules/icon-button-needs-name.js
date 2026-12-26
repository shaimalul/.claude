/**
 * A button or link whose only content is an icon has no accessible name: a
 * screen reader says "button" and nothing else. Checked when every child is a
 * childless icon (`<svg />`, `<i />`, or a component named like `CloseIcon`)
 * and the control has no aria-label, aria-labelledby, title, or spread props.
 */

const { tagName, isDomTag, hasSpread, literalAttribute, hasAnyAttribute } = require('../jsx');

const NAME_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'title'];
const CONTROL_ROLES = new Set(['button', 'link']);
const ICON_COMPONENT = /^(?:Icon|Icon[A-Z]\w*|\w+Icon)$/;
const NOT_ICON = /(?:Button|Link|Text|Label)$/;

function isControl(opening) {
  const name = tagName(opening.name);
  return (isDomTag(name) && ['button', 'a'].includes(name)) || CONTROL_ROLES.has(literalAttribute(opening, 'role'));
}

function isIcon(child) {
  if (child.type !== 'JSXElement' || child.children.length > 0) return false;
  if (hasAnyAttribute(child.openingElement, NAME_ATTRIBUTES)) return false;
  const name = tagName(child.openingElement.name);
  const last = name.split('.').pop();
  return ['svg', 'i'].includes(name) || (ICON_COMPONENT.test(last) && !NOT_ICON.test(last));
}

const isBlank = child =>
  (child.type === 'JSXText' && !child.value.trim()) ||
  (child.type === 'JSXExpressionContainer' && child.expression.type === 'JSXEmptyExpression');

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'An icon-only button or link has an accessible name' },
    messages: { name: 'Icon-only control has no accessible name. Add aria-label naming the action ("Close"), and aria-hidden="true" on the icon.' },
    schema: [],
  },
  create(context) {
    return {
      JSXElement(node) {
        const opening = node.openingElement;
        if (!isControl(opening) || hasSpread(opening) || hasAnyAttribute(opening, NAME_ATTRIBUTES)) return;
        const content = node.children.filter(child => !isBlank(child));
        if (content.length > 0 && content.every(isIcon)) context.report({ node: opening, messageId: 'name' });
      },
    };
  },
};
