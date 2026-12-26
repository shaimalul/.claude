/**
 * A prop value that branches between calls or chains three or more
 * conditions is named first (`const buttonText = ...`, `const isDisabled =
 * ...`), so the JSX reads as a list of named values. Event handlers are left
 * alone.
 */

const { some, isFunction } = require('../ast');

const MAX_CONDITIONS = 2;

/** Operands of a chain of && / || */
const conditionCount = node => (node.type === 'LogicalExpression' && node.operator !== '??' ? conditionCount(node.left) + conditionCount(node.right) : 1);

/** `a || b?.name || ''`: a fallback chain that ends in a default value, not a condition */
const rightmost = node => (node.type === 'LogicalExpression' ? rightmost(node.right) : node);
const isDefault = node => ['Literal', 'TemplateLiteral'].includes(node.type) || (node.type === 'ArrayExpression' && !node.elements.length) || (node.type === 'ObjectExpression' && !node.properties.length);

function isComplex(context, value) {
  if (value.type === 'ConditionalExpression') {
    return [value.consequent, value.alternate].some(branch => some(context, branch, node => node.type === 'CallExpression' && !isFunction(node.parent)));
  }
  return value.type === 'LogicalExpression' && conditionCount(value) > MAX_CONDITIONS && !isDefault(rightmost(value));
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Complex prop values are named variables, not inline expressions' },
    messages: { complex: "The '{{name}}' prop holds a complex expression. Name it first (const buttonText = ..., const isDisabled = ...) and pass the variable." },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        const value = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : null;
        if (!value || /^on[A-Z]/.test(node.name.name ?? '') || node.name.name === 'key') return;
        if (isComplex(context, value)) context.report({ node, messageId: 'complex', data: { name: node.name.name } });
      },
    };
  },
};
