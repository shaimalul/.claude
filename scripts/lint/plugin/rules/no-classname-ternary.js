/**
 * Conditional classes go through classNames (or clsx), not a template literal
 * with a ternary or `&&` inside: the template leaves empty strings and
 * `false` in the class list and is hard to read.
 */

const CONDITIONAL = new Set(['ConditionalExpression', 'LogicalExpression']);

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Conditional class names use classNames, not template-literal ternaries' },
    messages: { ternary: "Conditional class inside a template literal. Use classNames('card', { selected: isSelected }) (or clsx, whichever the project has)." },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (!/^(?:className|class)$/.test(node.name.name || '') || node.value?.type !== 'JSXExpressionContainer') return;
        const { expression } = node.value;
        if (expression.type === 'TemplateLiteral' && expression.expressions.some(part => CONDITIONAL.has(part.type))) {
          context.report({ node, messageId: 'ternary' });
        }
      },
    };
  },
};
